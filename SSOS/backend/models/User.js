const { defineModel } = require('../db/supabaseModel');

const User = defineModel({
  name: 'User',
  table: 'users',
  columns: {
    id: 'id',
    authUserId: 'auth_user_id',
    name: 'name',
    email: 'email',
    phone: 'phone',
    status: 'status',
    role: 'role',
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  },
  toSafeObject(user) {
    return {
      id: String(user.id || user._id),
      name: user.name,
      email: user.email,
      phone: user.phone || '',
      status: user.status || 'active',
      role: user.role,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  },
});

module.exports = User;
