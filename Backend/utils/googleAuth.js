const { google } = require('googleapis');

const authenticateGoogle = async () => {
const credentials = {
client_email: process.env.GOOGLE_CLIENT_EMAIL,
private_key: process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, '\n'),
};

if (!credentials.client_email || !credentials.private_key) {
throw new Error('Google Cloud credentials are missing from environment variables');
}

const auth = new google.auth.JWT(
credentials.client_email,
null,
credentials.private_key,
['https://www.googleapis.com/auth/spreadsheets.readonly']
);
await auth.authorize();
return auth;
};

const getInvestigators = async () => {
const auth = await authenticateGoogle();
const sheets = google.sheets({ version: 'v4', auth });
const spreadsheetId = '14XBYzaloTLXONugCCE_guJg-7lg5MzSzgGyMCHmbXcA';
const range = "'Form responses 2'!B2:F";
const response = await sheets.spreadsheets.values.get({ spreadsheetId, range });
const rows = response.data.values || [];
return rows
.filter((row) => row.length >= 5)
.map((row) => ({
email: row[0] || 'N/A',
serviceNumber: row[1] || 'N/A',
rank: row[2] || 'N/A',
name: row[3] || 'N/A',
trade: row[4] || 'N/A',
}));
};

module.exports = { getInvestigators };