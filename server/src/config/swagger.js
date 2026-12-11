export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'SafeRoad API',
    version: '1.0.0',
    description: 'School-bus tracking, trip management, student safety, and parent notification API.'
  },
  servers: [
    {
      url: '/api/v1',
      description: 'SafeRoad REST API v1'
    }
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT'
      }
    }
  },
  security: [{ bearerAuth: [] }],
  paths: {
    '/health': {
      get: {
        tags: ['System'],
        summary: 'Check API and MongoDB health',
        security: [],
        responses: { 200: { description: 'Healthy' }, 503: { description: 'Database unavailable' } }
      }
    },
    '/auth/register': {
      post: { tags: ['Auth'], summary: 'Register a parent account', security: [], responses: { 201: { description: 'Registered' } } }
    },
    '/auth/login': {
      post: { tags: ['Auth'], summary: 'Log in with email and password', security: [], responses: { 200: { description: 'Authenticated' } } }
    },
    '/auth/refresh': {
      post: { tags: ['Auth'], summary: 'Refresh access token using httpOnly cookie', security: [], responses: { 200: { description: 'Refreshed' } } }
    },
    '/auth/logout': {
      post: { tags: ['Auth'], summary: 'Revoke refresh token and clear cookie', responses: { 200: { description: 'Logged out' } } }
    },
    '/auth/me': {
      get: { tags: ['Auth'], summary: 'Get authenticated user profile', responses: { 200: { description: 'User profile' } } },
      patch: { tags: ['Auth'], summary: 'Update own profile', responses: { 200: { description: 'Updated' } } }
    },
    '/auth/me/avatar': {
      post: { tags: ['Auth'], summary: 'Upload profile avatar image', responses: { 200: { description: 'Updated' } } },
      delete: { tags: ['Auth'], summary: 'Remove profile avatar image', responses: { 200: { description: 'Removed' } } }
    },
    '/auth/change-password': {
      post: { tags: ['Auth'], summary: 'Change own password', responses: { 200: { description: 'Updated' } } }
    },
    '/auth/forgot-password': {
      post: { tags: ['Auth'], summary: 'Request dev password reset token', security: [], responses: { 200: { description: 'Token issued' } } }
    },
    '/auth/reset-password': {
      post: { tags: ['Auth'], summary: 'Reset password using token', security: [], responses: { 200: { description: 'Reset complete' } } }
    },
    '/dashboard/summary': {
      get: { tags: ['Dashboard'], summary: 'Fleet KPI summary and recent activity', responses: { 200: { description: 'Summary data' } } }
    },
    '/tracking/live': {
      get: { tags: ['Tracking'], summary: 'Role-scoped live bus locations and active trips', responses: { 200: { description: 'Live tracking payload' } } }
    },
    '/buses': {
      get: { tags: ['Buses'], summary: 'List paginated buses', responses: { 200: { description: 'Bus list' } } },
      post: { tags: ['Buses'], summary: 'Create a bus (manager/admin)', responses: { 201: { description: 'Created' } } }
    },
    '/buses/{id}': {
      get: { tags: ['Buses'], summary: 'Get bus details', responses: { 200: { description: 'Bus' } } },
      patch: { tags: ['Buses'], summary: 'Update bus', responses: { 200: { description: 'Updated' } } },
      delete: { tags: ['Buses'], summary: 'Delete bus (admin)', responses: { 200: { description: 'Deleted' } } }
    },
    '/routes': {
      get: { tags: ['Routes'], summary: 'List paginated routes', responses: { 200: { description: 'Route list' } } },
      post: { tags: ['Routes'], summary: 'Create route with ordered stops', responses: { 201: { description: 'Created' } } }
    },
    '/routes/{id}': {
      get: { tags: ['Routes'], summary: 'Get route details', responses: { 200: { description: 'Route' } } },
      patch: { tags: ['Routes'], summary: 'Update route', responses: { 200: { description: 'Updated' } } },
      delete: { tags: ['Routes'], summary: 'Delete route (admin)', responses: { 200: { description: 'Deleted' } } }
    },
    '/trips': {
      get: { tags: ['Trips'], summary: 'List paginated trips', responses: { 200: { description: 'Trip list' } } },
      post: { tags: ['Trips'], summary: 'Create scheduled trip', responses: { 201: { description: 'Created' } } }
    },
    '/trips/{id}': {
      get: { tags: ['Trips'], summary: 'Get trip details and stop ETAs', responses: { 200: { description: 'Trip detail' } } }
    },
    '/trips/{id}/start': {
      post: { tags: ['Trips'], summary: 'Start a trip and notify parents', responses: { 200: { description: 'Started' } } }
    },
    '/trips/{id}/complete': {
      post: { tags: ['Trips'], summary: 'Complete a trip', responses: { 200: { description: 'Completed' } } }
    },
    '/trips/{id}/simulate-step': {
      post: { tags: ['Trips'], summary: 'Advance simulated GPS coordinates along route', responses: { 200: { description: 'Updated coordinates and ETAs' } } }
    },
    '/trips/{id}/delay': {
      patch: { tags: ['Trips'], summary: 'Flag delay and notify parents/managers', responses: { 200: { description: 'Delayed' } } }
    },
    '/trips/{id}/checkins/{studentId}': {
      patch: { tags: ['Trips'], summary: 'Update student pickup/drop-off status', responses: { 200: { description: 'Updated' } } }
    },
    '/students': {
      get: { tags: ['Students'], summary: 'List students (manager/admin)', responses: { 200: { description: 'Student list' } } },
      post: { tags: ['Students'], summary: 'Create student record', responses: { 201: { description: 'Created' } } }
    },
    '/parent/overview': {
      get: { tags: ['Parent'], summary: 'Parent child bus, ETA, and check-in overview', responses: { 200: { description: 'Parent overview' } } }
    },
    '/incidents': {
      get: { tags: ['Incidents'], summary: 'List role-scoped safety incidents', responses: { 200: { description: 'Incident list' } } },
      post: { tags: ['Incidents'], summary: 'Report safety incident', responses: { 201: { description: 'Created' } } }
    },
    '/incidents/{id}/status': {
      patch: { tags: ['Incidents'], summary: 'Update incident status (manager/admin)', responses: { 200: { description: 'Updated' } } }
    },
    '/notifications': {
      get: { tags: ['Notifications'], summary: 'List user notifications', responses: { 200: { description: 'Notifications' } } }
    },
    '/notifications/{id}/read': {
      patch: { tags: ['Notifications'], summary: 'Mark notification read', responses: { 200: { description: 'Updated' } } }
    },
    '/notifications/read-all': {
      post: { tags: ['Notifications'], summary: 'Mark all notifications read', responses: { 200: { description: 'Updated' } } }
    },
    '/users': {
      get: { tags: ['Users'], summary: 'List users/drivers (manager/admin)', responses: { 200: { description: 'Users' } } },
      post: { tags: ['Users'], summary: 'Create user (admin)', responses: { 201: { description: 'Created' } } }
    },
    '/settings': {
      get: { tags: ['Settings'], summary: 'Get system settings', responses: { 200: { description: 'Settings' } } },
      patch: { tags: ['Settings'], summary: 'Update system settings (admin)', responses: { 200: { description: 'Updated' } } }
    }
  }
};
