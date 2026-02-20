# OrbitStars - Real-Time Satellite Tracker

A beautiful, interactive 3D visualization of satellites in real-time, with accurate star positions based on your GPS location.

## Features

- 🌍 **GPS-Based Positioning**: Uses your device's GPS to show satellites exactly where you would see them in the sky
- 🛰️ **Real-Time Updates**: Satellite positions update every 5 seconds
- ⭐ **Accurate Star Background**: Thousands of stars positioned based on your location and time
- 🎨 **Color-Coded Satellites**:
  - **Purple**: Starlink satellites
  - **Blue**: ISS (International Space Station)
  - **Green**: GPS satellites
  - **Red**: Other satellites
- 🧭 **Horizon Compass**: Shows North, South, East, and West directions
- 🖱️ **Interactive Controls**: Click and drag to rotate, scroll to zoom
- 📊 **Satellite Index**: Sidebar showing all visible satellites with details
- 💡 **Hover Previews**: Hover over satellites to see detailed information

## How to Use

1. **Open the website** - Open `index.html` in a modern web browser
2. **Allow location access** - The site will request your GPS location for accurate positioning
3. **Explore**:
   - Click and drag to rotate the view
   - Scroll to zoom in/out
   - Hover over satellites to see details
   - Click on satellites in the sidebar to focus on them
4. **Customize**:
   - Toggle stars on/off
   - Toggle horizon display
   - Adjust star density

## Technical Details

- Uses **Three.js** for 3D rendering
- Fetches real satellite data from:
  - CelesTrak API for Starlink satellites
  - WhereTheISS.at API for ISS position
- Converts GPS coordinates to 3D space coordinates
- Shows only satellites above the horizon
- Updates every 5 seconds automatically

## Requirements

- Modern web browser with WebGL support
- Internet connection (for satellite data APIs)
- GPS-enabled device (or allow manual location entry)

## Browser Compatibility

- Chrome/Edge (recommended)
- Firefox
- Safari
- Opera

## Notes

- Satellite positions are approximate and updated every 5 seconds
- Star positions are generated based on star catalog data
- Some satellites may not be visible if they're below the horizon
- The visualization is optimized for performance with many satellites

Enjoy tracking satellites in real-time! 🚀





