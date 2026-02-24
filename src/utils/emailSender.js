const { spawn } = require('child_process');
const config = require('../config');

// Helper function to encode display name for email headers if it contains non-ASCII characters
function encodeHeader(str) {
  // Check if string contains non-ASCII characters
  if (/[\u0080-\uFFFF]/.test(str)) {
    // Encode using RFC 2047 format: =?UTF-8?B?encoded_string?=
    const encoded = Buffer.from(str, 'utf8').toString('base64');
    return `=?UTF-8?B?${encoded}?=`;
  }
  return str;
}

/**
 * Send email using swaks
 * @param {string} to - Recipient email address
 * @param {string} subject - Email subject
 * @param {string} body - Email body
 * @returns {Promise<string>} - Promise that resolves with the output from swaks
 */
function sendEmailWithSwaks(to, subject, body, recipientDisplayName, recipientAddress) {
  return new Promise((resolve, reject) => {
    if (!config.smtp.useSwaks) {
      reject(new Error('Swaks is not enabled in configuration'));
      return;
    }

    const displayName = config.smtp.displayName || 'User Name';
    const encodedDisplayName = encodeHeader(displayName);

    const encodedRecipientDisplayName = encodeHeader(recipientDisplayName);

    const args = [
      config.smtp.swaksPath,
      '--to', to,
      '--from', config.smtp.from,
      '--h-From', `"${encodedDisplayName}" <${config.smtp.from}>`,
      '--h-TO', `"${encodedRecipientDisplayName}" <${recipientAddress}>`,
      '--server', config.smtp.host,
      '--port', config.smtp.port,
      '--data', '-'
    ];

    console.log('Executing swaks command with args:', args.slice(0, 3), '...'); // Skip showing password in logs

    const child = spawn('perl', args, { stdio: ['pipe', 'pipe', 'pipe'], encoding: 'utf8' });

    // Prepare email content with proper headers
    const emailContent = `Subject: ${subject}\nContent-Type: text/html; charset=UTF-8\n\n${body}`;

    // Write email content to stdin ensuring UTF-8 encoding
    child.stdin.write(Buffer.from(emailContent, 'utf8'));
    child.stdin.end();

    // Handle stdout
    let stdout = '';
    child.stdout.on('data', (data) => {
      stdout += data.toString('utf8');
    });

    // Handle stderr
    let stderr = '';
    child.stderr.on('data', (data) => {
      stderr += data.toString('utf8');
    });

    // Handle process completion
    child.on('close', (code) => {
      if (code !== 0) {
        console.error('Error executing swaks:', `Process exited with code ${code}`, stderr);
        reject(new Error(`Swaks process exited with code ${code}. stderr: ${stderr}`));
        return;
      }

      console.log('Swaks output:', stdout);
      if (stderr) {
        console.error('Swaks stderr:', stderr);
      }

      resolve(stdout);
    });

    // Handle process errors
    child.on('error', (error) => {
      console.error('Error executing swaks:', error.message);
      reject(error);
    });
  });
}

/**
 * Check if swaks is properly configured
 * @returns {boolean} - True if swaks is enabled and properly configured
 */
function isSwaksConfigured() {
  return config.smtp.useSwaks === 'true' || config.smtp.useSwaks === true;
}

module.exports = {
  sendEmailWithSwaks,
  isSwaksConfigured
};
