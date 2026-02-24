require('dotenv').config();

const sessionSecret = process.env.SESSION_SECRET || 'a_default_session_secret_for_development';

if (process.env.NODE_ENV === 'production' && sessionSecret === 'a_default_session_secret_for_development') {
  console.warn('WARNING: The session secret is not set. Please set the SESSION_SECRET environment variable in production.');
}

module.exports = {
  sessionSecret,
  smtp: {
    // Standard SMTP settings
    host: process.env.SMTP_HOST || 'smtp.mailtrap.io',
    port: process.env.SMTP_PORT || 2525,
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',

    // Swaks-specific settings (alternative to standard SMTP)
    useSwaks: process.env.USE_SWAKS || false, // Flag to enable swaks (instead of standard SMTP)
    swaksPath: process.env.SWAKS_PATH || './swaks.pl', // Path to swaks executable
    from: process.env.SMTP_FROM || process.env.INFOSEC_USER || 'infosec@company.com', // From address for swaks
    displayName: process.env.SMTP_DISPLAY_NAME || process.env.INFOSEC_DISPLAY_NAME || 'User Name' // Display name for the From header
  },
  infSec: process.env.INFOSEC_USER || 'infosec@company.com',
  baseUrl: process.env.BASE_URL || 'https://localhost:8443',
  hostName: process.env.HOSTNAME || 'localhost',
  httpPort: parseInt(process.env.HTTPPORT) || 80,
  httpsPort: parseInt(process.env.HTTPSPORT) || 8443,
  hostIp: process.env.HOSTIP || '0.0.0.0'
};
