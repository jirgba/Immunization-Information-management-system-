const https = require('https');

const sendSMS = async (phone, message) => {
    const apiKey = process.env.TEXTBEE_API_KEY || process.env.TEXT_BEE;
    const deviceId = process.env.TEXTBEE_DEVICE_ID;
    const baseUrl = process.env.TEXTBEE_BASE_URL || 'https://api.textbee.dev';

    if (!apiKey || !deviceId) {
        console.log(`[SMS MOCK] To: ${phone} | Message: ${message}`);
        console.warn('[SMS WARNING] Missing TEXTBEE_API_KEY or TEXTBEE_DEVICE_ID - running in mock mode');
        return true;
    }

    console.log(`[SMS] Starting request to TEXTBEE for phone: ${phone}`);
    console.log(`[SMS] Using base URL: ${baseUrl}`);
    console.log(`[SMS] Using device ID: ${deviceId}`);

    const payload = JSON.stringify({
        recipients: [phone],
        message,
    });

    const url = new URL(`${baseUrl}/api/v1/gateway/devices/${deviceId}/send-sms`);

    const options = {
        hostname: url.hostname,
        port: url.port || 443,
        path: url.pathname + (url.search || ''),
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'x-api-key': apiKey,
        },
        timeout: 15000
    };

    return new Promise((resolve) => {
        const req = https.request(options, (res) => {
            let data = '';
            res.on('data', (chunk) => (data += chunk));
            res.on('end', () => {
                const success = res.statusCode >= 200 && res.statusCode < 300;
                if (!success) {
                    console.error(`[SMS ERROR] Status ${res.statusCode} from TEXTBEE API:`);
                    console.error(`[SMS ERROR] Response body: ${data}`);
                } else {
                    console.log(`[SMS OK] Successfully sent to ${phone}`);
                }
                resolve(success);
            });
        });

        req.on('error', (err) => {
            console.error(`[SMS ERROR] Request failed for phone ${phone}:`, err.message);
            console.error(`[SMS ERROR] Stack:`, err.stack);
            resolve(false);
        });

        req.on('timeout', () => {
            console.error(`[SMS ERROR] Request timeout for phone ${phone}`);
            req.destroy();
            resolve(false);
        });

        req.write(payload);
        req.end();
    });
};

const templates = {
    English: (name, vaccine, date) => `Your child ${name} is due for ${vaccine} on ${date}.`,
    Yoruba: (name, vaccine, date) => `Ọmọ rẹ ${name} yẹ fun ${vaccine} ni ${date}.`,
    Hausa: (name, vaccine, date) => `Yaronku ${name} ya kamata ya karbi ${vaccine} a ranar ${date}.`,
    Igbo: (name, vaccine, date) => `Nwa gị ${name} kwesịrị ịnata ${vaccine} na ${date}.`
};

const resolveTemplate = (language) => templates[language] || templates.English;

module.exports = { sendSMS, resolveTemplate };
