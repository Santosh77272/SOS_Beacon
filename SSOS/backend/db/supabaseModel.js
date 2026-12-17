const crypto = require('crypto');
const db = require('./supabase');

function columnFor(config, field) {
  const key = field === '_id' ? 'id' : field;
  const column = config.columns[key];
  if (!column) throw new Error(`Unknown ${config.name} field: ${field}`);
  return column;
}

function normalizeFilterValue(value) {
  return value instanceof Date ? value.toISOString() : value;
}

function quoteFilterValue(value) {
  return `"${String(normalizeFilterValue(value)).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

function filterExpression(config, filter = {}) {
  const expressions = [];
  for (const [field, condition] of Object.entries(filter || {})) {
    if (field === '$or' || field === '$and') {
      if (!Array.isArray(condition) || condition.length === 0) {
        expressions.push(field === '$or' ? 'id.eq.__no_matching_record__' : 'id.not.is.null');
      } else {
        const nested = condition.map((item) => filterExpression(config, item));
        expressions.push(`${field === '$or' ? 'or' : 'and'}(${nested.join(',')})`);
      }
      continue;
    }

    const column = columnFor(config, field);
    if (condition && typeof condition === 'object' && !(condition instanceof Date) && !Array.isArray(condition)) {
      for (const [operator, operand] of Object.entries(condition)) {
        if (operator === '$options') continue;
        const postgrestOperator = {
          $in: 'in',
          $ne: 'neq',
          $gte: 'gte',
          $gt: 'gt',
          $lte: 'lte',
          $lt: 'lt',
          $regex: condition.$options?.includes('i') ? 'ilike' : 'like',
        }[operator];
        if (!postgrestOperator) throw new Error(`Unsupported ${config.name} filter operator: ${operator}`);
        if (operator === '$in') {
          expressions.push(
            Array.isArray(operand) && operand.length
              ? `${column}.in.(${operand.map(quoteFilterValue).join(',')})`
              : 'id.eq.__no_matching_record__',
          );
        } else if (operator === '$regex') {
          expressions.push(`${column}.${postgrestOperator}.${quoteFilterValue(`%${String(operand)}%`)}`);
        } else {
          expressions.push(`${column}.${postgrestOperator}.${quoteFilterValue(operand)}`);
        }
      }
    } else if (condition === null) {
      expressions.push(`${column}.is.null`);
    } else {
      expressions.push(`${column}.eq.${quoteFilterValue(condition)}`);
    }
  }
  return expressions.join(',');
}

function applyFilter(query, config, filter = {}) {
  for (const [field, condition] of Object.entries(filter || {})) {
    if (field === '$or' || field === '$and') {
      if (!Array.isArray(condition) || condition.length === 0) {
        if (field === '$or') query = query.eq('id', '__no_matching_record__');
        continue;
      }
      if (field === '$or') {
        query = query.or(condition.map((item) => filterExpression(config, item)).join(','));
      } else {
        for (const item of condition) query = applyFilter(query, config, item);
      }
      continue;
    }

    const column = columnFor(config, field);
    if (condition && typeof condition === 'object' && !(condition instanceof Date) && !Array.isArray(condition)) {
      for (const [operator, operand] of Object.entries(condition)) {
        if (operator === '$options') continue;
        if (operator === '$in') {
          query = Array.isArray(operand) && operand.length
            ? query.in(column, operand.map(normalizeFilterValue))
            : query.eq(config.columns.id, '__no_matching_record__');
        }
        else if (operator === '$ne') query = operand === null ? query.not(column, 'is', null) : query.neq(column, normalizeFilterValue(operand));
        else if (operator === '$gte') query = query.gte(column, normalizeFilterValue(operand));
        else if (operator === '$gt') query = query.gt(column, normalizeFilterValue(operand));
        else if (operator === '$lte') query = query.lte(column, normalizeFilterValue(operand));
        else if (operator === '$lt') query = query.lt(column, normalizeFilterValue(operand));
        else if (operator === '$regex') {
          const value = `%${String(operand).replace(/[%_]/g, '\\$&')}%`;
          query = condition.$options?.includes('i') ? query.ilike(column, value) : query.like(column, value);
        } else throw new Error(`Unsupported ${config.name} filter operator: ${operator}`);
      }
    } else if (condition === null) {
      query = query.is(column, null);
    } else {
      query = query.eq(column, normalizeFilterValue(condition));
    }
  }
  return query;
}

function selectedColumns(query, config) {
  const selected = new Set(Object.keys(config.columns));
  for (const field of config.defaultExcluded || []) selected.delete(field);

  if (query.projection) {
    const tokens = query.projection.trim().split(/\s+/).filter(Boolean);
    const inclusions = tokens.filter((token) => !token.startsWith('+') && !token.startsWith('-'));
    const exclusions = tokens.filter((token) => token.startsWith('-'));
    const additions = tokens.filter((token) => token.startsWith('+')).map((token) => token.slice(1));
    if (inclusions.length) {
      selected.clear();
      selected.add('id');
      for (const field of inclusions) selected.add(field === '_id' ? 'id' : field);
    }
    for (const field of exclusions) selected.delete(field.slice(1));
    for (const field of additions) selected.add(field === '_id' ? 'id' : field);
  }

  const columns = [...selected]
    .filter((field) => config.columns[field])
    .map((field) => config.columns[field]);
  return { fields: selected, select: columns.join(',') || config.columns.id };
}

function fromRow(row, config, selectedFields = null) {
  if (!row) return null;
  const data = {};
  for (const [field, column] of Object.entries(config.columns)) {
    if ((!selectedFields || selectedFields.has(field)) && Object.prototype.hasOwnProperty.call(row, column)) {
      data[field] = row[column];
    }
  }
  if (data.id) data._id = data.id;
  return new ModelDocument(data, config);
}

function serializeValue(value) {
  if (value === undefined) return null;
  if (Array.isArray(value)) return value.map(serializeValue);
  if (value && typeof value === 'object' && typeof value.toHexString === 'function') return value.toHexString();
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, serializeValue(item)]));
  }
  return value;
}

function cloneValue(value) {
  if (value instanceof Date) return new Date(value.getTime());
  if (Array.isArray(value)) return value.map(cloneValue);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, cloneValue(item)]));
  }
  return value;
}

function toRow(input, config, includeId = true) {
  const row = {};
  for (const [field, column] of Object.entries(config.columns)) {
    if ((!includeId && field === 'id') || input[field] === undefined) continue;
    row[column] = serializeValue(input[field]);
  }
  return row;
}

class ModelDocument {
  constructor(data, config) {
    Object.assign(this, data);
    this._config = config;
    if (this.id && !this._id) this._id = this.id;
    this._original = Object.fromEntries(
      Object.keys(config.columns).map((field) => [field, cloneValue(this[field])]),
    );
  }

  toSafeObject() {
    if (!this._config.toSafeObject) return { ...this };
    return this._config.toSafeObject(this);
  }

  async save() {
    const { table, config } = { table: this._config.table, config: this._config };
    const id = this.id || this._id;
    if (!id) throw new Error(`${config.name} cannot be saved without an id.`);
    if (config.columns.updatedAt) this.updatedAt = new Date();

    const changed = {};
    for (const field of Object.keys(config.columns)) {
      if (field === 'id') continue;
      const current = this[field];
      const previous = this._original[field];
      const equal = current instanceof Date && previous instanceof Date
        ? current.getTime() === previous.getTime()
        : JSON.stringify(current) === JSON.stringify(previous);
      if (!equal) changed[field] = current;
    }
    const row = toRow(changed, config, false);
    if (Object.keys(row).length === 0) return this;

    const { data, error } = await db.getClient()
      .from(table)
      .update(row)
      .eq(config.columns.id, String(id))
      .select('*')
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new Error(`${config.name} record ${id} no longer exists.`);
    Object.assign(this, fromRow(data, config));
    this._original = Object.fromEntries(
      Object.keys(config.columns).map((field) => [field, cloneValue(this[field])]),
    );
    return this;
  }

  async deleteOne() {
    const id = this.id || this._id;
    const { error, count } = await db.getClient()
      .from(this._config.table)
      .delete({ count: 'exact' })
      .eq(this._config.columns.id, String(id));
    if (error) throw error;
    return { rowCount: count || 0 };
  }
}

function defineModel(config) {
  const { table, columns } = config;

  class ModelQuery {
    constructor(filter = {}, one = false) {
      this.filter = filter;
      this.one = one;
      this.sortSpec = null;
      this.offset = 0;
      this.rowLimit = one ? 1 : null;
      this.projection = null;
      this.populateField = null;
    }

    sort(spec) {
      this.sortSpec = spec;
      return this;
    }

    skip(count) {
      this.offset = Math.max(0, Number(count) || 0);
      return this;
    }

    limit(count) {
      this.rowLimit = Math.max(0, Number(count) || 0);
      return this;
    }

    select(fields) {
      this.projection = fields;
      return this;
    }

    populate(field, fields) {
      this.populateField = { field, fields };
      return this;
    }

    lean() {
      return this;
    }

    async execute() {
      const projection = selectedColumns(this, config);
      if (this.rowLimit === 0) return this.one ? null : [];

      let query = db.getClient().from(table).select(projection.select);
      query = applyFilter(query, config, this.filter);
      if (this.sortSpec) {
        for (const [field, direction] of Object.entries(this.sortSpec)) {
          query = query.order(columnFor(config, field), { ascending: Number(direction) >= 0 });
        }
      }
      if (this.rowLimit !== null) {
        query = query.range(this.offset, this.offset + this.rowLimit - 1);
      } else if (this.offset) {
        query = query.range(this.offset, this.offset + 999);
      }
      const { data, error } = this.one ? await query.maybeSingle() : await query;
      if (error) throw error;
      let records = (this.one ? (data ? [data] : []) : data || [])
        .map((row) => fromRow(row, config, projection.fields));

      if (this.populateField) {
        const { field, fields } = this.populateField;
        const User = require('../models/User');
        records = await Promise.all(records.map(async (record) => {
          const relatedId = record[field];
          if (relatedId) {
            const userQuery = User.findById(relatedId);
            if (fields) userQuery.select(fields);
            record[field] = await userQuery;
          }
          return record;
        }));
      }
      return this.one ? records[0] || null : records;
    }

    then(resolve, reject) {
      return this.execute().then(resolve, reject);
    }

    catch(reject) {
      return this.execute().catch(reject);
    }
  }

  class Model {
    static find(filter = {}) {
      return new ModelQuery(filter);
    }

    static findOne(filter = {}) {
      return new ModelQuery(filter, true);
    }

    static findById(id) {
      return new ModelQuery({ _id: id }, true);
    }

    static async create(input) {
      const data = { ...input, id: String(input.id || input._id || crypto.randomBytes(12).toString('hex')) };
      const { data: row, error } = await db.getClient()
        .from(table)
        .insert(toRow(data, config))
        .select('*')
        .single();
      if (error) throw error;
      return fromRow(row, config);
    }

    static async insertMany(inputs) {
      const records = [];
      for (const input of inputs) records.push(await Model.create(input));
      return records;
    }

    static async countDocuments(filter = {}) {
      let query = db.getClient().from(table).select(columns.id, { count: 'exact', head: true });
      query = applyFilter(query, config, filter);
      const { count, error } = await query;
      if (error) throw error;
      return count || 0;
    }

    static async exists(filter = {}) {
      return (await Model.countDocuments(filter)) > 0;
    }

    static async updateMany(filter, update) {
      const changes = { ...(update.$set || update) };
      if (columns.updatedAt && changes.updatedAt === undefined) changes.updatedAt = new Date();
      delete changes.id;
      delete changes._id;
      const row = toRow(changes, config, false);
      if (Object.keys(row).length === 0) return { rowCount: 0 };
      let query = db.getClient().from(table).update(row, { count: 'exact' });
      query = applyFilter(query, config, filter);
      const { count, error } = await query;
      if (error) throw error;
      return { rowCount: count || 0 };
    }

    static async deleteMany(filter) {
      let query = db.getClient().from(table).delete({ count: 'exact' });
      query = applyFilter(query, config, filter);
      const { count, error } = await query;
      if (error) throw error;
      return { rowCount: count || 0 };
    }

    static async deleteOne(filter) {
      const record = await Model.findOne(filter);
      return record ? record.deleteOne() : { rowCount: 0 };
    }

    static async findOneAndUpdate(filter, update, options = {}) {
      const record = await Model.findOne(filter);
      if (!record) return null;
      const original = Object.fromEntries(Object.keys(record).map((key) => [key, record[key]]));
      Object.assign(record, update.$set || update);
      await record.save();
      return options.new ? record : new ModelDocument(original, config);
    }

    static async distinct(field, filter = {}) {
      const records = await Model.find(filter).select(field === '_id' ? 'id' : field);
      const value = field === '_id' ? 'id' : field;
      return [...new Set(records.map((record) => record[value]).filter((item) => item != null))];
    }

    static async aggregate() {
      throw new Error(`Aggregate queries are not configured for ${config.name}.`);
    }
  }

  Model.table = table;
  Model.columns = columns;
  Model.config = config;
  return Model;
}

module.exports = { defineModel };
