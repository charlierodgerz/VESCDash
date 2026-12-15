# LanePilot

A navigation web app that tells you **exactly which lane to be in** (built for confusing interchanges like Dubai's).

- Lane diagram before every junction, with the correct lanes in green
- Tap the lane you're in → "Move over 2 lanes to the RIGHT" (on screen and spoken)
- Remembers which side you exited on, so it can guess your lane at the next junction
- Satellite map (Esri imagery) with a tilted 3D, heading-up driving view; night and day map styles too
- Speed cameras from OpenStreetMap, speed limit sign, speeding warning
- Report police / cameras / accidents / hazards / traffic / closed lanes (Waze-style)
- Voice guidance, automatic rerouting, and a simulated demo drive

## Run it
Open `index.html` over HTTPS (e.g. GitHub Pages). On iPhone: Safari → Share → **Add to Home Screen**.
Tap **Try the demo** to watch a simulated drive from Dubai Marina to Dubai Mall.

## Data
Free OpenStreetMap services: OSRM (routes + lanes), Overpass (speed cameras), Nominatim (search), CARTO map tiles.
These public servers are for light use; a real launch needs your own servers.

Reports are saved on this device only. Sharing police reports with other drivers needs a backend server.
