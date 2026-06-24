// Performance optimized API configuration
// Prevents multiple redundant API calls and improves loading speed

const API_CONFIG = {
  // Cache responses to prevent redundant requests
  cache: new Map(),

  // Batch similar requests together
  pendingRequests: new Map(),

  // API base URL detection
  getBaseURL() {
    if (typeof window !== "undefined" && window.location) {
      const hostname = window.location.hostname;

      if (
        hostname === "45.84.156.110" ||
        hostname.includes("vps") ||
        !hostname.includes("localhost")
      ) {
        return "http://45.84.156.110:5000";
      }
    }
    return "http://localhost:5000";
  },

  // Optimized fetch with caching
  async fetch(endpoint, options = {}) {
    const url = this.getBaseURL() + endpoint;
    const cacheKey = url + JSON.stringify(options);

    // Return cached response if available and fresh (30 seconds)
    if (this.cache.has(cacheKey)) {
      const cached = this.cache.get(cacheKey);
      if (Date.now() - cached.timestamp < 30000) {
        return cached.data;
      }
    }

    // Prevent duplicate requests
    if (this.pendingRequests.has(cacheKey)) {
      return this.pendingRequests.get(cacheKey);
    }

    // Make the request
    const promise = fetch(url, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...options.headers,
      },
    })
      .then((response) => {
        this.pendingRequests.delete(cacheKey);

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        return response.json().then((data) => {
          // Cache successful responses
          this.cache.set(cacheKey, {
            data: data,
            timestamp: Date.now(),
          });
          return data;
        });
      })
      .catch((error) => {
        this.pendingRequests.delete(cacheKey);
        throw error;
      });

    this.pendingRequests.set(cacheKey, promise);
    return promise;
  },

  // Clear cache
  clearCache() {
    this.cache.clear();
  },
};

export default API_CONFIG;
