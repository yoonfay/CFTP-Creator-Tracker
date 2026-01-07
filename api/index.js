// Vercel serverless function wrapper for Express app
// This file is the entry point for Vercel deployments

const app = require('../server');

// Export as Vercel serverless function
module.exports = app;

