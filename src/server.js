/**
 * Server configuration and startup
 * Handles HTTPS/HTTP server setup and graceful shutdown
 */

const https = require('https');
const http = require('http');
const fs = require('fs');
const express = require('express');
const config = require('./config');

/**
 * Create HTTPS server
 * @param {Object} app - Express application
 * @returns {https.Server} HTTPS server instance
 */
function createHttpsServer(app) {
  const sslOptions = {
    key: fs.readFileSync('key.pem'),
    cert: fs.readFileSync('cert.pem')
  };

  const httpsServer = https.createServer(sslOptions, app);

  httpsServer.on('error', (error) => {
    console.error('HTTPS server error:', error);
  });

  return httpsServer;
}

/**
 * Create HTTP redirect server
 * @param {string} hostName - Hostname for redirect
 * @returns {http.Server} HTTP server instance
 */
function createHttpRedirectServer(hostName) {
  const httpApp = express();

  httpApp.get('*', (req, res) => {
    res.redirect(`https://${hostName}${req.url}`);
  });

  const httpServer = http.createServer(httpApp);

  httpServer.on('error', (error) => {
    console.error('HTTP server error:', error);
    if (error.code === 'EACCES') {
      console.log('Insufficient privileges for port 80. Run with sudo');
    }
  });

  return httpServer;
}

/**
 * Start servers
 * @param {Object} app - Express application
 * @param {Function} callback - Callback after servers start
 * @returns {Object} { httpsServer, httpServer }
 */
function startServers(app, callback) {
  const httpsServer = createHttpsServer(app);
  const httpServer = createHttpRedirectServer(config.hostName);

  httpsServer.listen(config.httpsPort, config.hostIp, () => {
    console.log('HTTPS server is running on all interfaces:');
    console.log(`  Local: https://localhost:${config.httpsPort}`);
    console.log(`  Remote: https://${config.hostName}:${config.httpsPort}`);

    if (callback) {
      callback();
    }
  });

  httpServer.listen(config.httpPort, config.hostIp, () => {
    console.log('HTTP server on port 80 is redirecting to HTTPS');
  });

  return { httpsServer, httpServer };
}

/**
 * Setup graceful shutdown
 * @param {Object} httpsServer - HTTPS server instance
 * @param {Object} httpServer - HTTP server instance
 */
function setupGracefulShutdown(httpsServer, httpServer) {
  const shutdown = (signal) => {
    console.log(`${signal} received, shutting down gracefully...`);

    const closeServers = () => {
      httpsServer.close(() => {
        console.log('HTTPS server closed');
      });

      httpServer.close(() => {
        console.log('HTTP server closed');
      });
    };

    // Close database connection if available
    const { db } = require('./db');
    if (db) {
      db.close(() => {
        console.log('Database connection closed');
        closeServers();
      });
    } else {
      closeServers();
    }

    // Force exit after timeout
    setTimeout(() => {
      console.error('Forcing process exit...');
      process.exit(1);
    }, 10000);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

module.exports = {
  startServers,
  setupGracefulShutdown,
  createHttpsServer,
  createHttpRedirectServer,
};
