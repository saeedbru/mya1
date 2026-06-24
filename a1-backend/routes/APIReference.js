// API Reference Documentation

/**
 * API Response Format for GET List Endpoints
 *
 * All GET list endpoints will return the following structure:
 *
 * Response:
 * {
 *   data: [...],        // The array of items returned
 *   count: N,          // The total count of items
 *   page: X,           // The current page number
 *   pageSize: Y        // The number of items per page
 * }
 *
 * Example:
 * {
 *   data: [
 *     { id: 1, name: "User1" },
 *     { id: 2, name: "User2" },
 *     ...
 *   ],
 *   count: 100,
 *   page: 1,
 *   pageSize: 10
 * }
 */