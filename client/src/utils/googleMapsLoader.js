/**
 * Google Maps JavaScript API dynamic loader.
 * Loads the Google Maps script once and provides a promise that resolves with `window.google.maps`.
 */

let googleMapsPromise = null

export const getGoogleMapsApiKey = () => {
  if (typeof window === 'undefined') return ''
  return (
    localStorage.getItem('saferide_gmaps_api_key') ||
    import.meta.env.VITE_GOOGLE_MAPS_API_KEY ||
    ''
  )
}

export const setGoogleMapsApiKey = (key) => {
  if (typeof window === 'undefined') return
  if (key && key.trim()) {
    localStorage.setItem('saferide_gmaps_api_key', key.trim())
  } else {
    localStorage.removeItem('saferide_gmaps_api_key')
  }
}

export const loadGoogleMaps = (apiKey) => {
  const key = apiKey || getGoogleMapsApiKey()

  if (!key) {
    return Promise.reject(new Error('No Google Maps API Key provided'))
  }

  if (window.google && window.google.maps) {
    return Promise.resolve(window.google.maps)
  }

  if (googleMapsPromise) {
    return googleMapsPromise
  }

  googleMapsPromise = new Promise((resolve, reject) => {
    // Check if script already in document
    const existingScript = document.getElementById('saferide-gmaps-script')
    if (existingScript) {
      if (window.google && window.google.maps) {
        resolve(window.google.maps)
        return
      }
      existingScript.addEventListener('load', () => resolve(window.google.maps))
      existingScript.addEventListener('error', (err) => reject(err))
      return
    }

    const script = document.createElement('script')
    script.id = 'saferide-gmaps-script'
    script.type = 'text/javascript'
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
      key
    )}&libraries=geometry,places`
    script.async = true
    script.defer = true

    script.onload = () => {
      if (window.google && window.google.maps) {
        resolve(window.google.maps)
      } else {
        reject(new Error('Google Maps script loaded but window.google.maps is undefined'))
      }
    }

    script.onerror = (err) => {
      googleMapsPromise = null
      reject(new Error('Failed to load Google Maps script. Check your API key and network.'))
    }

    document.head.appendChild(script)
  })

  return googleMapsPromise
}

/**
 * Uber/Rapido-inspired minimalist light silver map style for Google Maps.
 */
export const UBER_LIGHT_MAP_STYLES = [
  {
    featureType: 'all',
    elementType: 'geometry',
    stylers: [{ color: '#f5f5f5' }],
  },
  {
    featureType: 'all',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#616161' }],
  },
  {
    featureType: 'all',
    elementType: 'labels.text.stroke',
    stylers: [{ color: '#f5f5f5' }],
  },
  {
    featureType: 'administrative.land_parcel',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#bdbdbd' }],
  },
  {
    featureType: 'poi',
    elementType: 'geometry',
    stylers: [{ color: '#eeeeee' }],
  },
  {
    featureType: 'poi',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#757575' }],
  },
  {
    featureType: 'poi.park',
    elementType: 'geometry',
    stylers: [{ color: '#e5f5e0' }],
  },
  {
    featureType: 'poi.park',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#9e9e9e' }],
  },
  {
    featureType: 'road',
    elementType: 'geometry',
    stylers: [{ color: '#ffffff' }],
  },
  {
    featureType: 'road.arterial',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#757575' }],
  },
  {
    featureType: 'road.highway',
    elementType: 'geometry',
    stylers: [{ color: '#dadada' }],
  },
  {
    featureType: 'road.highway',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#616161' }],
  },
  {
    featureType: 'road.local',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#9e9e9e' }],
  },
  {
    featureType: 'transit.line',
    elementType: 'geometry',
    stylers: [{ color: '#e5e5e5' }],
  },
  {
    featureType: 'transit.station',
    elementType: 'geometry',
    stylers: [{ color: '#eeeeee' }],
  },
  {
    featureType: 'water',
    elementType: 'geometry',
    stylers: [{ color: '#c9e8fb' }],
  },
  {
    featureType: 'water',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#9e9e9e' }],
  },
]
