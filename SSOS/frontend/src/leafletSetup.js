// Global Leaflet bootstrap for the live map (OpenStreetMap tiles).
//
// - Imports the Leaflet stylesheet.
// - Points Leaflet's default marker icon at real asset URLs. In a bundled
//   build the relative "marker-icon.png" path Leaflet uses by default would
//   resolve against the page path and break — importing the PNGs here lets
//   Vite copy them into the bundle and makes the URLs absolute.

import 'leaflet/dist/leaflet.css'
import L from 'leaflet'
import markerIcon from 'leaflet/dist/images/marker-icon.png'
import markerIconRetina from 'leaflet/dist/images/marker-icon-2x.png'
import markerShadow from 'leaflet/dist/images/marker-shadow.png'

L.Icon.Default.mergeOptions({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIconRetina,
  shadowUrl: markerShadow,
})

export default L
