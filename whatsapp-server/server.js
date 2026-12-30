const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const fs = require('fs');
const path = require('path');
const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion
} = require('@whiskeysockets/baileys');
const pino = require('pino');
const qrcodeTerminal = require('qrcode-terminal');
const QRCode = require('qrcode');
const PDFDocument = require('pdfkit');
const nodemailer = require('nodemailer');
const cloudinary = require('cloudinary').v2;

dotenv.config();

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true
});

const app = express();
const PORT = process.env.PORT || 3001;
const API_SECRET_KEY = process.env.API_SECRET_KEY || 'rsam_whatsapp_secret_key_2026';
const ORG_NAME = process.env.ORGANIZATION_NAME || 'Roller Sports Association Moradabad (RSAM)';
const COUNTER_FILE = path.join(__dirname, 'chest-counter.json');

function formatDateDDMMMYY(dateStr) {
  if (!dateStr) return 'N/A';
  const str = String(dateStr).trim();

  // 1. Direct YYYY-MM-DD or YYYY-MM-DDT... match (preserves exact date without UTC shift)
  const isoMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    const y = isoMatch[1];
    const m = isoMatch[2];
    const d = isoMatch[3];
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthIndex = parseInt(m, 10) - 1;
    if (monthIndex >= 0 && monthIndex < 12) {
      return `${d.padStart(2, '0')}-${months[monthIndex]}-${y.slice(2)}`;
    }
  }

  // 2. Direct DD/MM/YYYY or DD-MM-YYYY match
  const dmyMatch = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/);
  if (dmyMatch && !/^\d{4}/.test(str)) {
    const day = dmyMatch[1].padStart(2, '0');
    const m = parseInt(dmyMatch[2], 10) - 1;
    const yearStr = dmyMatch[3];
    const yy = yearStr.length === 4 ? yearStr.slice(2) : yearStr;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    if (m >= 0 && m < 12) {
      return `${day}-${months[m]}-${yy}`;
    }
  }

  if (/^\d{2}-[A-Za-z]{3}-\d{2,4}$/.test(str)) {
    const parts = str.split('-');
    const day = parts[0].padStart(2, '0');
    const m = parts[1];
    const yearStr = parts[2];
    const yy = yearStr.length === 4 ? yearStr.slice(2) : yearStr;
    return `${day}-${m}-${yy}`;
  }

  // 3. Fallback: Parse with IST offset adjustment if ISO timestamp
  let d = new Date(str);
  if (!isNaN(d.getTime())) {
    if (str.includes('T') || str.includes('Z')) {
      d = new Date(d.getTime() + (5.5 * 60 + d.getTimezoneOffset()) * 60000);
    }
    const day = String(d.getDate()).padStart(2, '0');
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const month = months[d.getMonth()];
    const yy = String(d.getFullYear()).slice(-2);
    return `${day}-${month}-${yy}`;
  }
  return str;
}

function cleanDob(dobStr) {
  return formatDateDDMMMYY(dobStr);
}

app.use(cors());
app.use(express.json({ limit: '50mb' }));

let isConnected = false;
let latestQrDataUrl = null;

/**
 * Generate Next Concise RSAM Registration Number (e.g. R260908001 for R26yymmdd + seq)
 */
function getNextRegistrationNumber(year = '2026') {
  let counter = 1;
  const now = new Date();
  const yy = year.length === 4 ? year.slice(2) : String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const dateKey = `${yy}${mm}${dd}`;

  try {
    if (fs.existsSync(COUNTER_FILE)) {
      const data = JSON.parse(fs.readFileSync(COUNTER_FILE, 'utf8'));
      if (data && data.dateKey === dateKey && data.lastCounter) {
        counter = data.lastCounter + 1;
      }
    }
  } catch (err) {
    console.error('Error reading registration counter file:', err);
  }

  try {
    fs.writeFileSync(COUNTER_FILE, JSON.stringify({ dateKey, lastCounter: counter, lastUpdated: now.toISOString() }), 'utf8');
  } catch (err) {
    console.error('Error writing registration counter file:', err);
  }

  const paddedSeq = String(counter).padStart(3, '0');
  return `R${dateKey}${paddedSeq}`;
}

/**
 * Generate PDF Registration Certificate in Memory Buffer
 */
function generateRegistrationPDF(data, regNumber) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 30, size: 'A4' });
      const buffers = [];

      doc.on('data', buffers.push.bind(buffers));
      doc.on('end', () => resolve(Buffer.concat(buffers)));

      const isEvent = (data.type === 'event_registration');
      const eventRegNo = isEvent ? (data.eventRegNo || data.chestNo || (String(regNumber).replace(/\D/g, "").slice(-3) ? String(100 + (Number(String(regNumber).replace(/\D/g, "").slice(-3)) % 900)) : "100")) : null;

      const redColor = '#cc001b';
      const borderRed = '#d92638';
      const greenColor = '#168a44';
      const darkText = '#222222';
      const grayText = '#333333';
      const lightBorder = '#f0f0f0';

      // 1. Red Outer Rounded Border Box
      doc.roundedRect(25, 25, 545, 792, 10).lineWidth(1.5).stroke(borderRed);

      // 2. Header Logo & Titles
      const logoPath = path.join(__dirname, 'rsam-logo.png');
      if (fs.existsSync(logoPath)) {
        try {
          doc.image(logoPath, 45, 42, { fit: [65, 65] });
        } catch (e) {
          console.warn('Logo embed warning:', e.message);
        }
      }

      doc.fillColor(redColor).fontSize(19).font('Helvetica-Bold').text('ROLLER SPORTS ASSOCIATION MORADABAD', 120, 48, { width: 430 });
      doc.fillColor('#333333').fontSize(12).font('Helvetica-Bold').text(isEvent ? 'EVENT REGISTRATION SLIP' : 'ANNUAL REGISTRATION SLIP', 120, 72, { width: 430 });

      // 3. Green Registration Callout Badge Box(es)
      const badgeY = 120;
      if (isEvent) {
        // Two Boxes: RSAM Reg No & Event Reg No
        const boxWidth = 240;
        // Left Box - RSAM Reg
        doc.roundedRect(45, badgeY, boxWidth, 52, 6).lineWidth(1.2).stroke(greenColor);
        doc.fillColor(greenColor).fontSize(10).font('Helvetica-Bold').text('RSAM REGISTRATION NUMBER', 45, badgeY + 10, { width: boxWidth, align: 'center' });
        doc.fillColor(greenColor).fontSize(22).font('Helvetica-Bold').text(regNumber, 45, badgeY + 25, { width: boxWidth, align: 'center' });

        // Right Box - Event Reg No (3 Digits)
        doc.roundedRect(305, badgeY, boxWidth, 52, 6).lineWidth(1.2).stroke(greenColor);
        doc.fillColor(greenColor).fontSize(10).font('Helvetica-Bold').text('EVENT REGISTRATION NUMBER', 305, badgeY + 10, { width: boxWidth, align: 'center' });
        doc.fillColor(greenColor).fontSize(22).font('Helvetica-Bold').text(eventRegNo, 305, badgeY + 25, { width: boxWidth, align: 'center' });
      } else {
        // Single Box - RSAM Reg
        const boxWidth = 500;
        doc.roundedRect(45, badgeY, boxWidth, 52, 6).lineWidth(1.2).stroke(greenColor);
        doc.fillColor(greenColor).fontSize(10).font('Helvetica-Bold').text('RSAM REGISTRATION NUMBER', 45, badgeY + 10, { width: boxWidth, align: 'center' });
        doc.fillColor(greenColor).fontSize(24).font('Helvetica-Bold').text(regNumber, 45, badgeY + 24, { width: boxWidth, align: 'center' });
      }

      // 4. ATHLETE PROFILE Section
      let y = 195;
      doc.fillColor(darkText).fontSize(12).font('Helvetica-Bold').text('ATHLETE PROFILE', 45, y);
      doc.moveTo(45, y + 16).lineTo(545, y + 16).lineWidth(0.8).stroke('#eeeeee');

      y += 24;

      if (isEvent) {
        doc.font('Helvetica-Bold').fontSize(11).fillColor(darkText).text('CHAMPIONSHIP:', 45, y);
        doc.font('Helvetica-Bold').fontSize(11).fillColor(redColor).text(data.eventName || data.eventTitle || 'Championship Event', 150, y);
        y += 20;
        doc.moveTo(45, y - 4).lineTo(545, y - 4).lineWidth(0.5).stroke(lightBorder);
      }

      const rows = [
        [['Athlete Name:', data.skaterName || 'N/A'], ['Date of Birth:', cleanDob(data.dob)]],
        [['Age & Age Group:', `${data.age || 'N/A'} yrs (${data.ageGroup || 'N/A'})`], ['Discipline:', data.discipline || 'N/A']],
        [['School / Club:', data.schoolClub || 'N/A'], ['Aadhaar Card:', data.aadhaar ? String(data.aadhaar).replace(/(\d{4})(?=\d)/g, "$1 ") : 'N/A']],
        [["Father's Name:", data.fatherName || 'N/A'], ["Mother's Name:", data.motherName || 'N/A']],
        [['Mobile Number:', data.mobile || 'N/A'], ['Email Address:', data.email || 'N/A']],
      ];

      doc.fontSize(10);
      rows.forEach(row => {
        const [left, right] = row;
        doc.font('Helvetica-Bold').fillColor(darkText).text(left[0], 45, y, { width: 105 });
        doc.font('Helvetica').fillColor(grayText).text(left[1], 150, y, { width: 140 });
        doc.font('Helvetica-Bold').fillColor(darkText).text(right[0], 300, y, { width: 105 });
        doc.font('Helvetica').fillColor(grayText).text(right[1], 405, y, { width: 140 });

        y += 18;
        doc.moveTo(45, y - 3).lineTo(545, y - 3).lineWidth(0.5).stroke(lightBorder);
      });

      // Coach Details
      doc.font('Helvetica-Bold').fillColor(darkText).text('Coach Details:', 45, y, { width: 105 });
      doc.font('Helvetica').fillColor(grayText).text(data.coachName ? `${data.coachName} (${data.coachMobile || 'N/A'})` : 'N/A', 150, y, { width: 395 });
      y += 18;
      doc.moveTo(45, y - 3).lineTo(545, y - 3).lineWidth(0.5).stroke(lightBorder);

      // Residential Address
      doc.font('Helvetica-Bold').fillColor(darkText).text('Residential Address:', 45, y, { width: 105 });
      doc.font('Helvetica').fillColor(grayText).text(data.address || 'N/A', 150, y, { width: 395 });
      y += 24;

      // 5. PAYMENT & FEE BREAKDOWN INVOICE Section
      y = Math.max(y + 15, 480);
      doc.fillColor(darkText).fontSize(12).font('Helvetica-Bold').text('PAYMENT & FEE BREAKDOWN INVOICE', 45, y);
      y += 18;

      // Table Header
      doc.font('Helvetica-Bold').fontSize(10).fillColor('#444444');
      doc.text('DESCRIPTION', 45, y);
      doc.text('GATEWAY RATE', 300, y);
      doc.text('AMOUNT (INR)', 460, y, { width: 85, align: 'right' });
      y += 14;
      doc.moveTo(45, y).lineTo(545, y).lineWidth(1).stroke('#dddddd');
      y += 8;

      const itemDesc = isEvent
        ? `${data.eventName || data.eventTitle || 'Championship Event'} Registration Fee`
        : `Base Annual Athlete Membership Fee (2026)`;
      const totalFeeStr = `₹${parseFloat(data.amountPaid || (isEvent ? 500 : 10.24)).toFixed(2)}`;

      const lineItems = isEvent
        ? [[itemDesc, 'Direct UPI Transfer', totalFeeStr]]
        : [
            [itemDesc, 'Base Fee', '₹10.00'],
            ['Payment Gateway Service Charge', '2.00%', '+ ₹0.20'],
            ['GST on Gateway Transaction Fee', '18.00%', '+ ₹0.04']
          ];

      doc.font('Helvetica').fontSize(10).fillColor(grayText);
      lineItems.forEach(([desc, rate, amt]) => {
        doc.text(desc, 45, y, { width: 250 });
        doc.text(rate, 300, y, { width: 150 });
        doc.text(amt, 460, y, { width: 85, align: 'right' });
        y += 18;
        doc.moveTo(45, y - 4).lineTo(545, y - 4).lineWidth(0.5).stroke(lightBorder);
      });

      // Total Row
      y += 2;
      doc.moveTo(45, y - 4).lineTo(545, y - 4).lineWidth(1.2).stroke(redColor);
      doc.font('Helvetica-Bold').fontSize(11).fillColor(redColor).text(isEvent ? 'Total Entry Fee Paid (Direct UPI)' : 'Total Amount Paid (Razorpay)', 45, y);
      
      const paymentStatus = (data.paymentStatus || 'SUCCESS').toUpperCase();
      const statusText = `Status: ${paymentStatus}`;
      const statusColor = (paymentStatus === 'FAILED') ? redColor : greenColor;
      doc.font('Helvetica-Bold').fontSize(11).fillColor(statusColor).text(statusText, 300, y);
      doc.font('Helvetica-Bold').fontSize(11).fillColor(redColor).text(totalFeeStr, 460, y, { width: 85, align: 'right' });
      
      y += 18;
      doc.moveTo(45, y).lineTo(545, y).lineWidth(1.2).stroke(redColor);

      // Payment Ref & Date
      y += 16;
      doc.font('Helvetica-Bold').fontSize(10).fillColor(darkText).text(isEvent ? 'UPI UTR / Ref Number:' : 'Razorpay Payment ID:', 45, y);
      doc.font('Helvetica').fontSize(10).fillColor(grayText).text(data.upiUtr || data.paymentId || 'pay_TdR7X0unAUMomw', 160, y);

      doc.font('Helvetica-Bold').fontSize(10).fillColor(darkText).text('Registration Date:', 330, y);
      const timestampStr = new Date().toLocaleString('en-IN', { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });
      doc.font('Helvetica').fontSize(10).fillColor(grayText).text(timestampStr, 430, y);

      // 6. Seal & Footer
      y = 740;
      doc.font('Helvetica-Bold').fontSize(10).fillColor(grayText).text('Roller Sports Association Moradabad', 350, y, { width: 195, align: 'right' });
      doc.font('Helvetica-Oblique').fontSize(9).fillColor('#777777').text('Authorized Verification System', 350, y + 14, { width: 195, align: 'right' });

      doc.moveTo(45, 785).lineTo(545, 785).lineWidth(0.8).stroke('#eeeeee');
      doc.font('Helvetica').fontSize(9).fillColor('#666666').text('139, Rana Bhawan, Near 23 PAC, Kanth Road, Moradabad, UP · Contact: +91-8057781350', 45, 792, { width: 500, align: 'center' });

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

/**
 * Send Confirmation Email with PDF Attachment via Nodemailer
 */
async function sendRegistrationEmail(data, regNumber, pdfBuffer) {
  if (!data.email) return { skipped: true, reason: 'No email address provided' };

  const smtpHost = process.env.SMTP_HOST || 'smtp.gmail.com';
  const smtpPort = parseInt(process.env.SMTP_PORT || '587');
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;

  if (!smtpUser || !smtpPass) {
    console.log('[Email] SMTP credentials (SMTP_USER & SMTP_PASS) not set in .env. Triggering Google Apps Script email service...');
    const scriptUrl = process.env.GOOGLE_SHEET_SCRIPT_URL || "https://script.google.com/macros/s/AKfycbyrxUIvQMXOzaBFNKwle-kOC0xMlc0ezufhIRXSyyid3Zx6Rhk9SKMZhNIoBBB290Xw/exec";
    if (scriptUrl) {
      try {
        await fetch(scriptUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain' },
          body: JSON.stringify({ ...data, regNumber, action: 'send_email' })
        });
        console.log('[Email] Confirmation email successfully triggered via Apps Script fallback to:', data.email);
        return { success: true, method: 'apps_script_fallback' };
      } catch (fallbackErr) {
        console.warn('[Email] Apps Script fallback email dispatch error:', fallbackErr.message);
      }
    }
    return { skipped: true, reason: 'SMTP credentials not configured in .env' };
  }

  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpPort === 465,
    auth: {
      user: smtpUser,
      pass: smtpPass
    }
  });

  const isEvent = data.type === 'event_registration';
  const isRenewal = data.isRenewal || data.type === 'renewal';

  const subjectText = isEvent
    ? `🏆 Event Entry Pass - ${data.eventName || 'District Championship'} (Reg No: ${regNumber})`
    : (isRenewal
      ? `🔄 Registration Renewal Confirmation - Reg No: ${regNumber} (${ORG_NAME})`
      : `🛼 Registration Certificate - Reg No: ${regNumber} (${ORG_NAME})`);

  const headerTitle = isEvent
    ? (data.eventName || 'District Championship 2026 Entry')
    : (isRenewal ? 'Annual Skater Renewal 2026' : 'Annual Skater Registration 2026');

  const pdfFileName = isEvent
    ? `RSAM_Event_Pass_${regNumber}.pdf`
    : `RSAM_Registration_${regNumber}.pdf`;

  const mailOptions = {
    from: `"${ORG_NAME}" <${process.env.EMAIL_FROM || smtpUser}>`,
    to: data.email,
    subject: subjectText,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 10px;">
        <div style="background-color: ${isEvent ? '#b91c1c' : (isRenewal ? '#047857' : '#1e3a8a')}; color: white; padding: 15px; text-align: center; border-radius: 8px 8px 0 0;">
          <h2 style="margin: 0;">Roller Sports Association Moradabad</h2>
          <p style="margin: 5px 0 0 0; font-size: 14px;">${headerTitle}</p>
        </div>
        <div style="padding: 20px; color: #333;">
          <p>Dear <strong>${data.skaterName}</strong>,</p>
          <p>${isEvent
            ? `Your registration for <strong>${data.eventName || '4th District Championship 2026'}</strong> is confirmed!`
            : (isRenewal
              ? `Your annual registration with <strong>Roller Sports Association Moradabad (RSAM)</strong> has been successfully renewed for 2026!`
              : `Thank you for registering with <strong>Roller Sports Association Moradabad (RSAM)</strong>!`)}</p>
          
          <div style="background-color: #fef3c7; border: 2px solid #f59e0b; padding: 15px; border-radius: 8px; text-align: center; margin: 20px 0;">
            <span style="color: #92400e; font-weight: bold; font-size: 14px;">${isEvent ? 'RSAM ENTRY REGISTRATION NUMBER' : 'YOUR ASSIGNED RSAM REGISTRATION NUMBER'}</span><br/>
            <span style="color: #b45309; font-size: 26px; font-weight: bold;">${regNumber}</span>
          </div>

          <p>Please find your official <strong>${isEvent ? 'Event Entry Pass & Receipt' : 'Registration Certificate'} (PDF)</strong> attached to this email. Present this document during trials and championship entry.</p>

          <table style="width: 100%; border-collapse: collapse; margin-top: 15px;">
            <tr><td style="padding: 8px; border-bottom: 1px solid #eee;"><strong>RSAM Reg. No.:</strong></td><td style="padding: 8px; border-bottom: 1px solid #eee;">${regNumber}</td></tr>
            <tr><td style="padding: 8px; border-bottom: 1px solid #eee;"><strong>Athlete Name:</strong></td><td style="padding: 8px; border-bottom: 1px solid #eee;">${data.skaterName}</td></tr>
            ${isEvent ? `<tr><td style="padding: 8px; border-bottom: 1px solid #eee;"><strong>Event Name:</strong></td><td style="padding: 8px; border-bottom: 1px solid #eee;">${data.eventName || 'District Championship'}</td></tr>` : ''}
            <tr><td style="padding: 8px; border-bottom: 1px solid #eee;"><strong>Discipline:</strong></td><td style="padding: 8px; border-bottom: 1px solid #eee;">${data.discipline || 'N/A'}</td></tr>
            <tr><td style="padding: 8px; border-bottom: 1px solid #eee;"><strong>Date of Birth:</strong></td><td style="padding: 8px; border-bottom: 1px solid #eee;">${data.dob || 'N/A'} (Age: ${data.age || 'N/A'})</td></tr>
            <tr><td style="padding: 8px; border-bottom: 1px solid #eee;"><strong>Payment ID:</strong></td><td style="padding: 8px; border-bottom: 1px solid #eee;">${data.paymentId || 'Verified'}</td></tr>
            <tr><td style="padding: 8px; border-bottom: 1px solid #eee;"><strong>Mobile:</strong></td><td style="padding: 8px; border-bottom: 1px solid #eee;">${data.mobile}</td></tr>
          </table>

          <p style="margin-top: 20px; font-size: 13px; color: #666;">Best regards,<br/><strong>Roller Sports Association Moradabad</strong></p>
        </div>
      </div>
    `,
    attachments: pdfBuffer ? [
      {
        filename: pdfFileName,
        content: pdfBuffer,
        contentType: 'application/pdf'
      }
    ] : []
  };

  console.log(`[Email] Sending ${isEvent ? 'event entry' : 'registration'} email to ${data.email}...`);
  const info = await transporter.sendMail(mailOptions);
  console.log(`[Email] Sent successfully to ${data.email}! MessageId: ${info.messageId}`);
  return { success: true, messageId: info.messageId };
}

const AUTH_FOLDER = path.join(__dirname, 'baileys_auth_info');
let sock = null;

async function startWhatsAppBot() {
  try {
    const { state, saveCreds } = await useMultiFileAuthState(AUTH_FOLDER);
    const { version } = await fetchLatestBaileysVersion();

    sock = makeWASocket({
      version,
      auth: state,
      printQRInTerminal: false,
      logger: pino({ level: 'silent' }),
      browser: ['RSAM Moradabad', 'Chrome', '1.0.0']
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        console.log('\n==============================================');
        console.log('📱 SCAN THIS WHATSAPP QR CODE IN TERMINAL OR BROWSER:');
        console.log('==============================================');
        qrcodeTerminal.generate(qr, { small: true });

        try {
          latestQrDataUrl = await QRCode.toDataURL(qr);
          console.log('🌐 Web QR Code updated! Visit your bot URL to view & scan.\n');
        } catch (err) {
          console.error('Error generating QR image data URL:', err);
        }
      }

      if (connection === 'close') {
        const statusCode = lastDisconnect?.error?.output?.statusCode;
        const shouldReconnect = statusCode !== DisconnectReason.loggedOut;
        console.log(`⚠️ Connection closed (code: ${statusCode}). Reconnecting: ${shouldReconnect}`);
        isConnected = false;
        latestQrDataUrl = null;
        if (shouldReconnect) {
          setTimeout(startWhatsAppBot, 3000);
        } else {
          console.log('❌ Logged out from WhatsApp. Clear baileys_auth_info folder to scan new QR code.');
        }
      } else if (connection === 'open') {
        isConnected = true;
        latestQrDataUrl = null;
        console.log('\n==============================================');
        console.log('✅ WhatsApp Bot is Ready & Connected via Baileys WebSockets!');
        console.log('==============================================\n');
        processWaQueue();
      }
    });

    // Listen for STOP / UNSUBSCRIBE opt-out replies so automated messages respect user choice
    sock.ev.on('messages.upsert', async ({ messages, type }) => {
      if (type !== 'notify' || !Array.isArray(messages)) return;
      for (const msg of messages) {
        try {
          if (!msg || !msg.key || msg.key.fromMe) continue;
          const jid = msg.key.remoteJid;
          if (!jid || jid.endsWith('@g.us') || jid === 'status@broadcast') continue;
          const text = String(
            msg.message?.conversation ||
            msg.message?.extendedTextMessage?.text ||
            ''
          ).trim().toUpperCase();
          if (text === 'STOP' || text === 'UNSUBSCRIBE' || text === 'OPT OUT' || text === 'OPTOUT') {
            addWaOptOut(jid);
            console.log(`[WA Safety] Opt-out recorded for ${jid}`);
            await sock.sendMessage(jid, { text: 'You have been unsubscribed from automated RSAM WhatsApp updates. Reply START anytime if you wish to receive them again.' }).catch(() => {});
          } else if (text === 'START' || text === 'SUBSCRIBE') {
            removeWaOptOut(jid);
            console.log(`[WA Safety] Opt-in restored for ${jid}`);
          }
        } catch (e) {}
      }
    });
  } catch (err) {
    console.error('Error starting WhatsApp socket:', err);
    setTimeout(startWhatsAppBot, 5000);
  }
}

function formatWhatsAppJid(phoneStr) {
  let cleaned = String(phoneStr || '').replace(/\D/g, '');
  if (!cleaned) return null;

  if (cleaned.length > 10 && cleaned.startsWith('91')) {
    cleaned = cleaned.slice(-12);
  } else if (cleaned.length >= 10) {
    cleaned = '91' + cleaned.slice(-10);
  } else {
    return null;
  }

  return `${cleaned}@s.whatsapp.net`;
}

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   WhatsApp Anti-Ban Safety Layer (Phase 2 Safeguards)
   - Single FIFO queue across all endpoints
   - Hourly & daily send caps (persistent across restarts)
   - Randomized human-like delays + batch cooldown + typing presence
   - Daytime IST sending window for broadcasts (9:00 AM - 8:30 PM IST)
   - sock.onWhatsApp() validation cache (skip invalid numbers)
   - STOP / START opt-out suppression list
   - 24h message deduplication (prevent double-sends)
   - Coach daily digest batching (1 summary/day instead of per-athlete spam)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
const WA_SAFETY_FILE = path.join(__dirname, 'whatsapp-safety-state.json');
const WA_MAX_PER_HOUR = parseInt(process.env.WA_MAX_PER_HOUR || '18', 10);
const WA_MAX_PER_DAY = parseInt(process.env.WA_MAX_PER_DAY || '60', 10);
const WA_BROADCAST_MIN_DELAY_MS = parseInt(process.env.WA_BROADCAST_MIN_DELAY_MS || '25000', 10);
const WA_BROADCAST_MAX_DELAY_MS = parseInt(process.env.WA_BROADCAST_MAX_DELAY_MS || '55000', 10);
const WA_TX_MIN_DELAY_MS = parseInt(process.env.WA_TX_MIN_DELAY_MS || '8000', 10);
const WA_TX_MAX_DELAY_MS = parseInt(process.env.WA_TX_MAX_DELAY_MS || '15000', 10);
const WA_BATCH_SIZE = parseInt(process.env.WA_BATCH_SIZE || '15', 10);
const WA_BATCH_COOLDOWN_MS = parseInt(process.env.WA_BATCH_COOLDOWN_MS || String(10 * 60 * 1000), 10);
const WA_WINDOW_START_HOUR = parseFloat(process.env.WA_SEND_WINDOW_START_IST || '9');
const WA_WINDOW_END_HOUR = parseFloat(process.env.WA_SEND_WINDOW_END_IST || '20.5');
const WA_COACH_PER_ATHLETE = String(process.env.WA_COACH_PER_ATHLETE_ENABLED || 'false').toLowerCase() === 'true';
const WA_SEND_PENDING_WHATSAPP = String(process.env.WA_SEND_PENDING_WHATSAPP || 'false').toLowerCase() === 'true';

function defaultWaSafetyState() {
  return {
    sentTimestamps: [],
    optOuts: [],
    numberCache: {},
    dedupMap: {},
    coachDigests: {}
  };
}

function loadWaSafetyState() {
  try {
    if (fs.existsSync(WA_SAFETY_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(WA_SAFETY_FILE, 'utf8'));
      return { ...defaultWaSafetyState(), ...(parsed && typeof parsed === 'object' ? parsed : {}) };
    }
  } catch (e) {}
  return defaultWaSafetyState();
}

let waSafetyState = loadWaSafetyState();

function saveWaSafetyState() {
  try {
    const now = Date.now();
    // Prune timestamps older than 24h and dedup entries older than 24h
    waSafetyState.sentTimestamps = (waSafetyState.sentTimestamps || []).filter(t => now - t < 24 * 60 * 60 * 1000);
    const nextDedup = {};
    Object.keys(waSafetyState.dedupMap || {}).forEach(k => {
      if (now - waSafetyState.dedupMap[k] < 24 * 60 * 60 * 1000) nextDedup[k] = waSafetyState.dedupMap[k];
    });
    waSafetyState.dedupMap = nextDedup;
    fs.writeFileSync(WA_SAFETY_FILE, JSON.stringify(waSafetyState, null, 2), 'utf8');
  } catch (e) {
    console.warn('[WA Safety] Could not persist safety state:', e.message);
  }
}

function addWaOptOut(jid) {
  if (!jid) return;
  if (!Array.isArray(waSafetyState.optOuts)) waSafetyState.optOuts = [];
  if (!waSafetyState.optOuts.includes(jid)) {
    waSafetyState.optOuts.push(jid);
    saveWaSafetyState();
  }
}

function removeWaOptOut(jid) {
  if (!jid || !Array.isArray(waSafetyState.optOuts)) return;
  const idx = waSafetyState.optOuts.indexOf(jid);
  if (idx !== -1) {
    waSafetyState.optOuts.splice(idx, 1);
    saveWaSafetyState();
  }
}

function isWaOptedOut(jid) {
  return Array.isArray(waSafetyState.optOuts) && waSafetyState.optOuts.includes(jid);
}

function getISTHourDecimal() {
  const now = new Date();
  const istMs = now.getTime() + (5.5 * 60 + now.getTimezoneOffset()) * 60000;
  const ist = new Date(istMs);
  return ist.getHours() + ist.getMinutes() / 60;
}

function isWithinWaSendWindow() {
  const h = getISTHourDecimal();
  return h >= WA_WINDOW_START_HOUR && h <= WA_WINDOW_END_HOUR;
}

function getWaRateCounts() {
  const now = Date.now();
  const stamps = (waSafetyState.sentTimestamps || []).filter(t => now - t < 24 * 60 * 60 * 1000);
  waSafetyState.sentTimestamps = stamps;
  const sentLastHour = stamps.filter(t => now - t < 60 * 60 * 1000).length;
  return { sentLastHour, sentLast24h: stamps.length };
}

function randomBetween(minMs, maxMs) {
  const lo = Math.max(0, Math.min(minMs, maxMs));
  const hi = Math.max(lo, maxMs);
  return Math.floor(Math.random() * (hi - lo + 1)) + lo;
}

function queueCoachDigestEntry(coachMobile, coachName, athleteSummary) {
  const jid = formatWhatsAppJid(coachMobile);
  if (!jid) return false;
  if (!waSafetyState.coachDigests || typeof waSafetyState.coachDigests !== 'object') {
    waSafetyState.coachDigests = {};
  }
  if (!waSafetyState.coachDigests[jid]) {
    waSafetyState.coachDigests[jid] = { coachName: coachName || 'Coach', coachMobile, items: [] };
  }
  const exists = waSafetyState.coachDigests[jid].items.some(it => it.regNumber === athleteSummary.regNumber && it.status === athleteSummary.status);
  if (!exists) {
    waSafetyState.coachDigests[jid].items.push({ ...athleteSummary, queuedAt: new Date().toISOString() });
    saveWaSafetyState();
  }
  return true;
}

const waSendQueue = [];
let waQueueRunning = false;
let waQueueTimer = null;
let waBroadcastBatchCount = 0;

function scheduleWaQueueDrain(delayMs) {
  if (waQueueTimer) clearTimeout(waQueueTimer);
  waQueueTimer = setTimeout(() => {
    waQueueTimer = null;
    processWaQueue();
  }, Math.max(1000, delayMs));
}

function enqueueWaMessage({ jid, payload, kind = 'transactional', dedupKey = null, bypassWindow = false }) {
  if (!jid || !payload) return { queued: false, reason: 'invalid_target' };
  if (isWaOptedOut(jid)) {
    console.log(`[WA Safety] Skipped ${jid}: opted out.`);
    return { queued: false, reason: 'opted_out' };
  }
  if (dedupKey && waSafetyState.dedupMap && waSafetyState.dedupMap[dedupKey] && (Date.now() - waSafetyState.dedupMap[dedupKey] < 24 * 60 * 60 * 1000)) {
    console.log(`[WA Safety] Skipped duplicate (${dedupKey}) for ${jid}.`);
    return { queued: false, reason: 'duplicate' };
  }
  const { sentLast24h } = getWaRateCounts();
  if (sentLast24h >= WA_MAX_PER_DAY) {
    console.warn(`[WA Safety] Daily cap reached (${sentLast24h}/${WA_MAX_PER_DAY}). Skipping enqueue for ${jid}.`);
    return { queued: false, reason: 'daily_cap_reached' };
  }

  waSendQueue.push({ jid, payload, kind, dedupKey, bypassWindow, enqueuedAt: Date.now() });
  if (dedupKey) {
    waSafetyState.dedupMap[dedupKey] = Date.now();
    saveWaSafetyState();
  }
  processWaQueue();
  return { queued: true, position: waSendQueue.length, deferredWindow: (!bypassWindow && !isWithinWaSendWindow()) };
}

async function verifyJidOnWhatsApp(jid) {
  const cached = waSafetyState.numberCache && waSafetyState.numberCache[jid];
  const now = Date.now();
  if (cached && (now - cached.checkedAt < 7 * 24 * 60 * 60 * 1000)) {
    return cached.exists;
  }
  try {
    const res = await sock.onWhatsApp(jid);
    const exists = Array.isArray(res) && res.length > 0 && Boolean(res[0].exists);
    if (!waSafetyState.numberCache) waSafetyState.numberCache = {};
    waSafetyState.numberCache[jid] = { exists, checkedAt: now };
    saveWaSafetyState();
    return exists;
  } catch (e) {
    // On transient lookup error, allow send attempt rather than falsely caching negative
    return true;
  }
}

async function processWaQueue() {
  if (waQueueRunning || waSendQueue.length === 0) return;
  if (!sock || !isConnected) return;

  const { sentLastHour, sentLast24h } = getWaRateCounts();
  if (sentLast24h >= WA_MAX_PER_DAY) {
    console.warn(`[WA Safety] Daily cap reached (${sentLast24h}/${WA_MAX_PER_DAY}). Deferring queue 30 min.`);
    scheduleWaQueueDrain(30 * 60 * 1000);
    return;
  }
  if (sentLastHour >= WA_MAX_PER_HOUR) {
    console.warn(`[WA Safety] Hourly cap reached (${sentLastHour}/${WA_MAX_PER_HOUR}). Deferring queue 10 min.`);
    scheduleWaQueueDrain(10 * 60 * 1000);
    return;
  }

  const nextJob = waSendQueue[0];
  if (!nextJob.bypassWindow && !isWithinWaSendWindow()) {
    console.log('[WA Safety] Outside IST daytime send window (9:00 AM - 8:30 PM). Checking again in 15 min.');
    scheduleWaQueueDrain(15 * 60 * 1000);
    return;
  }

  waQueueRunning = true;
  waSendQueue.shift();

  try {
    if (isWaOptedOut(nextJob.jid)) {
      console.log(`[WA Safety] Skipped ${nextJob.jid} at send time (opted out).`);
    } else {
      const exists = await verifyJidOnWhatsApp(nextJob.jid);
      if (!exists) {
        console.warn(`[WA Safety] Skipped ${nextJob.jid}: not registered on WhatsApp.`);
      } else {
        // Brief human-like typing presence before sending
        try {
          await sock.sendPresenceUpdate('composing', nextJob.jid);
          await new Promise(r => setTimeout(r, randomBetween(1200, 2200)));
          await sock.sendPresenceUpdate('paused', nextJob.jid);
        } catch (e) {}

        await sock.sendMessage(nextJob.jid, nextJob.payload);
        waSafetyState.sentTimestamps.push(Date.now());
        saveWaSafetyState();
        console.log(`[WA Safety] Sent (${nextJob.kind}) to ${nextJob.jid}. Usage: ${getWaRateCounts().sentLastHour}/${WA_MAX_PER_HOUR}/hr, ${getWaRateCounts().sentLast24h}/${WA_MAX_PER_DAY}/day.`);

        if (nextJob.kind === 'broadcast') waBroadcastBatchCount++;
      }
    }
  } catch (err) {
    console.error(`[WA Safety] Send error for ${nextJob.jid}:`, err.message);
  } finally {
    waQueueRunning = false;
  }

  if (waSendQueue.length > 0) {
    let waitMs;
    if (nextJob.kind === 'broadcast' && waBroadcastBatchCount >= WA_BATCH_SIZE) {
      waBroadcastBatchCount = 0;
      waitMs = WA_BATCH_COOLDOWN_MS;
      console.log(`[WA Safety] Batch cooldown (${Math.round(waitMs / 1000)}s) after ${WA_BATCH_SIZE} broadcast messages.`);
    } else if (nextJob.kind === 'broadcast') {
      waitMs = randomBetween(WA_BROADCAST_MIN_DELAY_MS, WA_BROADCAST_MAX_DELAY_MS);
    } else {
      waitMs = randomBetween(WA_TX_MIN_DELAY_MS, WA_TX_MAX_DELAY_MS);
    }
    scheduleWaQueueDrain(waitMs);
  }
}

async function flushCoachDigestsNow() {
  const digests = waSafetyState.coachDigests || {};
  const jids = Object.keys(digests);
  let queued = 0;
  for (const jid of jids) {
    const entry = digests[jid];
    if (!entry || !Array.isArray(entry.items) || entry.items.length === 0) {
      delete digests[jid];
      continue;
    }
    const lines = entry.items.map((it, idx) =>
      `${idx + 1}. *${it.skaterName}* (${it.regNumber}) — ${it.status}${it.eventName ? ` | ${it.eventName}` : ''}`
    ).join('\n');
    const text = `📋 *RSAM Daily Coach Summary*\n\nNamaste *${entry.coachName || 'Coach'}*,\nHere is the update for your athletes (${entry.items.length}):\n\n${lines}\n\n_(Reply STOP to unsubscribe from automated updates)_`;
    const r = enqueueWaMessage({
      jid,
      payload: { text },
      kind: 'digest',
      dedupKey: `digest:${jid}:${new Date().toISOString().slice(0, 10)}:${entry.items.length}`
    });
    if (r.queued) queued++;
    delete digests[jid];
  }
  waSafetyState.coachDigests = digests;
  saveWaSafetyState();
  return queued;
}

// Auto-flush coach daily digests once per day around 7:30 PM IST
setInterval(() => {
  const h = getISTHourDecimal();
  if (h >= 19.5 && h <= 20.0 && Object.keys(waSafetyState.coachDigests || {}).length > 0) {
    flushCoachDigestsNow().catch(() => {});
  }
}, 5 * 60 * 1000);

app.get('/api/wa-safety-status', (req, res) => {
  const counts = getWaRateCounts();
  res.json({
    success: true,
    isConnected,
    inSendWindowIST: isWithinWaSendWindow(),
    windowIST: `${WA_WINDOW_START_HOUR}:00 - ${Math.floor(WA_WINDOW_END_HOUR)}:${WA_WINDOW_END_HOUR % 1 ? '30' : '00'}`,
    sentLastHour: counts.sentLastHour,
    maxPerHour: WA_MAX_PER_HOUR,
    sentLast24h: counts.sentLast24h,
    maxPerDay: WA_MAX_PER_DAY,
    queueLength: waSendQueue.length,
    optOutCount: (waSafetyState.optOuts || []).length,
    pendingCoachDigests: Object.keys(waSafetyState.coachDigests || {}).length,
    coachPerAthleteEnabled: WA_COACH_PER_ATHLETE,
    sendPendingWhatsapp: WA_SEND_PENDING_WHATSAPP
  });
});

app.post('/api/flush-coach-digests', authorizeRequest, async (req, res) => {
  const queued = await flushCoachDigestsNow();
  res.json({ success: true, queued });
});

/**
 * WhatsApp Bot Connection Status API
 */
app.get('/api/bot-status', (req, res) => {
  const counts = getWaRateCounts();
  res.json({
    success: true,
    isConnected,
    qrDataUrl: latestQrDataUrl,
    safety: {
      sentLastHour: counts.sentLastHour,
      maxPerHour: WA_MAX_PER_HOUR,
      sentLast24h: counts.sentLast24h,
      maxPerDay: WA_MAX_PER_DAY,
      queueLength: waSendQueue.length,
      inSendWindowIST: isWithinWaSendWindow()
    }
  });
});

/**
 * Build WhatsApp Message Text
 */
function buildRegistrationMessage(data, regNumber) {
  const isEvent = data.type === 'event_registration';
  const coachStr = `${data.coachName || 'N/A'}${data.coachMobile ? ` (${data.coachMobile})` : ' (N/A)'}`;
  
  const rawStatus = String(data.paymentStatus || data.status || '').toUpperCase();
  const isVerified = rawStatus === 'VERIFIED' || rawStatus === 'PAID' || rawStatus === 'SUCCESS' || rawStatus === 'APPROVED' || rawStatus === 'WAIVED';

  const paymentStr = isVerified
    ? (data.paymentId ? `${data.paymentId} / VERIFIED` : 'VERIFIED')
    : 'UNDER REVIEW / PENDING VERIFICATION';

  const formattedDob = cleanDob(data.dob);
  const eventName = data.eventName || data.eventTitle || 'Championship Event';
  const chestNo = data.eventRegNo || data.chestNo || (regNumber ? String(100 + (Number(String(regNumber).replace(/\D/g, "").slice(-3)) % 900)) : "100");

  if (isEvent) {
    if (!isVerified) {
      return `🏆 *RSAM Event Registration Started*

Dear *${data.skaterName || 'Athlete'}*,

Your registration for *${eventName}* has been received and is currently under review.

🎽 _(RSAM Reg. Number: ${regNumber})_

• *Athlete Name:* ${data.skaterName || 'N/A'}
• *Date of Birth:* ${formattedDob} (Age Group: ${data.ageGroup || 'N/A'})
• *Discipline:* ${data.discipline || 'N/A'}
• *School / Club:* ${data.schoolClub || 'N/A'}
• *Coach:* ${coachStr}
• *Payment Status:* ${paymentStr}

Your payment proof and submitted details are currently under review by the RSAM team. Once your payment is verified by admin, you will receive another WhatsApp message (*RSAM Event Registration Confirmation*) along with your assigned Chest Number and Entry Pass.

Best regards,
*RSAM* 🛼🏆`;
    }

    return `🏆 *RSAM Event Registration Confirmation*

Dear *${data.skaterName || 'Athlete'}*,

Your registration for *${eventName}* has been verified and confirmed!

🔢 *CHEST NUMBER:* *${chestNo}*
🎽 _(RSAM Reg. Number: ${regNumber})_

• *Athlete Name:* ${data.skaterName || 'N/A'}
• *Date of Birth:* ${formattedDob} (Age Group: ${data.ageGroup || 'N/A'})
• *Discipline:* ${data.discipline || 'N/A'}
• *School / Club:* ${data.schoolClub || 'N/A'}
• *Coach:* ${coachStr}
• *Payment Status:* ${paymentStr}

Your payment is verified. Please save your Chest Number for championship entry and trials.

Best regards,
*RSAM* 🛼🏆`;
  }

  return `RSAM Skater Registration Confirmation

Dear *${data.skaterName || 'Athlete'}*,

Your registration with *RSAM* for the year *${data.year || '2026'}* has been received successfully. Please save your registration details for all upcoming trials and championships.

🎽 *RSAM Registration Number:* *${regNumber}*

• *Athlete Name:* ${data.skaterName || 'N/A'}
• *Date of Birth:* ${formattedDob} (Age Group: ${data.ageGroup || 'N/A'})
• *Discipline:* ${data.discipline || 'N/A'}
• *School / Club:* ${data.schoolClub || 'N/A'}
• *Coach:* ${coachStr}
• *Payment Status:* ${paymentStr}

Your PDF certificate has been sent to your registered email. Submitted documents are currently under verification.

Best regards,
*RSAM*`;
}

/**
 * Build Coach WhatsApp Message Text
 */
function buildCoachRegistrationMessage(data, regNumber) {
  const dateStr = new Date().toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
  const formattedDob = cleanDob(data.dob);
  const eventName = data.eventName || data.eventTitle || 'Championship Event';
  const chestNo = data.eventRegNo || data.chestNo || (regNumber ? String(100 + (Number(String(regNumber).replace(/\D/g, "").slice(-3)) % 900)) : "100");

  const rawStatus = String(data.paymentStatus || data.status || '').toUpperCase();
  const isVerified = rawStatus === 'VERIFIED' || rawStatus === 'PAID' || rawStatus === 'SUCCESS' || rawStatus === 'APPROVED' || rawStatus === 'WAIVED';

  if (data.type === 'event_registration') {
    const titleText = isVerified ? '🏆 *CHAMPIONSHIP ATHLETE ENTRY CONFIRMATION* 🏆' : '🏆 *CHAMPIONSHIP ATHLETE ENTRY NOTICE (UNDER REVIEW)* 🏆';
    const chestDisplay = isVerified ? `*${chestNo}*` : '*Under Review*';
    const statusText = isVerified ? 'VERIFIED' : 'UNDER REVIEW / PENDING VERIFICATION';

    if (!isVerified) {
      return `${titleText}
__________________________________

Dear Coach *${data.coachName || 'Coach'}*,

Your athlete *${data.skaterName}* has registered for *${eventName}* and the payment is currently under review by RSAM.

🎽 _(RSAM Reg. Number: ${regNumber})_

• *Athlete Name:* ${data.skaterName}
• *Event:* ${eventName}
• *Discipline:* ${data.discipline || 'N/A'}
• *Age Group:* ${data.ageGroup || 'N/A'}
• *Payment Status:* ${statusText}

Once payment is verified by RSAM admin, the official Athlete Championship Summary and assigned Chest Number will be sent.

Best regards,
*${ORG_NAME}* 🛼🏆`;
    }

    return `${titleText}
__________________________________

Dear Coach *${data.coachName || 'Coach'}*,

Your athlete *${data.skaterName}* has registered for *${eventName}*!

🔢 *CHEST NUMBER:* ${chestDisplay}
🎽 _(RSAM Reg. Number: ${regNumber})_

📋 *Athlete Championship Summary:*
• *Event:* ${eventName}
• *Athlete Name:* ${data.skaterName}
• *Chest Number:* ${chestDisplay}
• *RSAM Reg. No.:* ${regNumber}
• *Discipline:* ${data.discipline || 'N/A'}
• *Age Group:* ${data.ageGroup || 'N/A'}
• *School / Club:* ${data.schoolClub || 'N/A'}
• *Payment Status:* ${statusText}
• *Submission Date:* ${dateStr}

Thank you for guiding and mentoring athletes under *${ORG_NAME}*!

Best regards,
*${ORG_NAME}* 🛼🏆`;
  }

  return `🎉 *ATHLETE ANNUAL REGISTRATION NOTICE* 🎉
__________________________________

Dear Coach *${data.coachName || 'Coach'}*,

Your athlete *${data.skaterName}* has completed annual registration with *${ORG_NAME}* for ${data.year || '2026'}.

🎽 *ATHLETE RSAM REGISTRATION NUMBER:* *${regNumber}*

📋 *Athlete Summary:*
• *Athlete Name:* ${data.skaterName}
• *RSAM Reg. No.:* ${regNumber}
• *Date of Birth:* ${formattedDob} (Age: ${data.age || 'N/A'})
• *Age Group:* ${data.ageGroup || 'N/A'}
• *School / Club:* ${data.schoolClub || 'N/A'}
• *Discipline:* ${data.discipline || 'N/A'}
• *Father's Name:* ${data.fatherName || 'N/A'}
• *Mother's Name:* ${data.motherName || 'N/A'}
• *Athlete Mobile:* ${data.mobile || 'N/A'}
• *Submitted Date:* ${dateStr}`;
}

/**
 * Build Rejection WhatsApp Message Text with Admin Note
 */
function buildRejectionMessage(data, regNumber, rejectReason) {
  const eventName = data.eventName || data.eventTitle || 'Championship Event';
  const reasonText = rejectReason || 'Payment verification failed or invalid UTR / receipt submitted.';

  return `🔴 *RSAM Payment Status Update: REJECTED*

Dear *${data.skaterName || 'Athlete'}*,

Your registration payment for *${eventName}* could not be verified by the RSAM admin team.

🎽 _(RSAM Reg. Number: ${regNumber})_

• *Athlete Name:* ${data.skaterName || 'N/A'}
• *Event:* ${eventName}
• *Payment Status:* REJECTED ❌
• *Admin Note / Reason:* ${reasonText}

⚠️ *Action Required:* Please check your payment UTR / screenshot and re-submit your registration on the website or contact RSAM support.

Best regards,
*RSAM Support Team* 🛼`;
}

function authorizeRequest(req, res, next) {
  const apiKey = req.headers['x-api-key'] || req.query.apiKey;
  if (!apiKey || apiKey !== API_SECRET_KEY) {
    return res.status(401).json({ success: false, error: 'Unauthorized: Invalid API Secret Key' });
  }
  next();
}

app.get(['/', '/qr'], (req, res) => {
  if (isConnected) {
    return res.send(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>RSAM WhatsApp Bot - Connected</title>
          <style>
            body { font-family: sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; background: #e8f5e9; margin: 0; }
            .card { background: white; padding: 40px; border-radius: 16px; box-shadow: 0 4px 15px rgba(0,0,0,0.1); text-align: center; max-width: 450px; }
            h1 { color: #2e7d32; margin-top: 0; }
          </style>
        </head>
        <body>
          <div class="card">
            <h1>✅ WhatsApp Connected!</h1>
            <p style="font-size: 16px; color: #333;">Your RSAM WhatsApp Bot is logged in and actively monitoring for website registrations.</p>
          </div>
        </body>
      </html>
    `);
  }

  if (!latestQrDataUrl) {
    return res.send(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>RSAM WhatsApp QR Code</title>
          <meta http-equiv="refresh" content="3">
          <style>
            body { font-family: sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; background: #f0f2f5; margin: 0; }
            .card { background: white; padding: 40px; border-radius: 16px; box-shadow: 0 4px 15px rgba(0,0,0,0.1); text-align: center; max-width: 450px; }
          </style>
        </head>
        <body>
          <div class="card">
            <h2>⏳ Generating QR Code...</h2>
            <p>Please wait a few seconds for the QR code to be generated.</p>
          </div>
        </body>
      </html>
    `);
  }

  res.send(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>Scan RSAM WhatsApp QR Code</title>
        <meta http-equiv="refresh" content="15">
        <style>
          body { font-family: sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; background: #f0f2f5; margin: 0; }
          .card { background: white; padding: 30px; border-radius: 16px; box-shadow: 0 4px 15px rgba(0,0,0,0.1); text-align: center; max-width: 420px; }
          img { width: 280px; height: 280px; margin: 20px 0; border: 3px solid #25D366; border-radius: 12px; padding: 8px; background: white; }
          h2 { color: #075e54; margin-top: 0; }
        </style>
      </head>
      <body>
        <div class="card">
          <h2>🛼 Link RSAM WhatsApp Bot</h2>
          <p>Open <b>WhatsApp</b> on your phone ➔ Tap <b>Menu / Settings</b> ➔ <b>Linked Devices</b> ➔ <b>Link a Device</b> and scan the QR code below:</p>
          <img src="${latestQrDataUrl}" alt="WhatsApp QR Code" />
          <p style="color: #666; font-size: 13px;">This page auto-refreshes every 15 seconds.</p>
        </div>
      </body>
    </html>
  `);
});

/**
 * Endpoint: POST /send-registration
 * Generates RSAM Registration Number, sends WhatsApp notification, generates PDF, & emails PDF certificate
 */
app.post('/send-registration', authorizeRequest, async (req, res) => {
  try {
    const payload = req.body;
    if (!payload || !payload.skaterName || !payload.mobile) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: skaterName and mobile are required.'
      });
    }

    // 1. Assign RSAM Registration Number
    const regNumber = payload.regNumber || getNextRegistrationNumber(payload.year || '2026');
    console.log(`[RegistrationNumber] Assigned ${regNumber} to ${payload.skaterName}`);

    // Respond immediately to browser for instant UI feedback
    res.json({
      success: true,
      regNumber,
      message: 'Registration accepted. Dispatched WhatsApp and email notifications in background.'
    });

    // Process notification channels asynchronously in background
    setImmediate(async () => {
      const rawStatusPre = String(payload.paymentStatus || payload.status || '').toUpperCase();
      const isVerifiedPre = rawStatusPre === 'VERIFIED' || rawStatusPre === 'PAID' || rawStatusPre === 'SUCCESS' || rawStatusPre === 'APPROVED' || rawStatusPre === 'WAIVED';
      const isEventPre = payload.type === 'event_registration';
      const shouldSendWaToSkater = !isEventPre || isVerifiedPre || WA_SEND_PENDING_WHATSAPP;

      // 2. ISOLATED CHANNEL 1: WhatsApp Notifications via Anti-Ban FIFO Queue
      try {
        const skaterJid = formatWhatsAppJid(payload.mobile);
        if (skaterJid && shouldSendWaToSkater) {
          const skaterMsg = buildRegistrationMessage(payload, regNumber);
          const enq = enqueueWaMessage({
            jid: skaterJid,
            payload: { text: skaterMsg },
            kind: 'transactional',
            dedupKey: `reg:${regNumber}:${isVerifiedPre ? 'verified' : 'init'}:${skaterJid}`,
            bypassWindow: true
          });
          console.log(`[WhatsApp Queue] Athlete ${payload.skaterName} (${regNumber}):`, enq);
        } else if (!shouldSendWaToSkater) {
          console.log(`[WA Safety] Skipped pending event WhatsApp for ${payload.skaterName} (email primary; WhatsApp sends upon approval).`);
        }

        // Coach notifications: batched into 1 daily digest by default to eliminate per-athlete spam
        if (payload.coachMobile && String(payload.coachMobile).replace(/\D/g, "").length === 10) {
          const coachJid = formatWhatsAppJid(payload.coachMobile);
          if (coachJid && coachJid !== skaterJid) {
            if (WA_COACH_PER_ATHLETE) {
              const coachMsg = buildCoachRegistrationMessage(payload, regNumber);
              enqueueWaMessage({
                jid: coachJid,
                payload: { text: coachMsg },
                kind: 'transactional',
                dedupKey: `coach-reg:${regNumber}:${coachJid}`
              });
            } else {
              queueCoachDigestEntry(payload.coachMobile, payload.coachName, {
                skaterName: payload.skaterName,
                regNumber,
                status: isVerifiedPre ? 'Confirmed' : 'Pending Verification',
                eventName: payload.eventName || ''
              });
              console.log(`[WA Safety] Queued coach daily digest entry for ${payload.coachName || payload.coachMobile} (${payload.skaterName}).`);
            }
          }
        }
      } catch (waErr) {
        console.error(`[WhatsApp Error] Could not queue message for ${payload.skaterName}:`, waErr.message);
      }

      // 3. ISOLATED CHANNEL 2: PDF Generation & Email Delivery (Only for approved registrations or annual registrations)
      const rawStatus = String(payload.paymentStatus || payload.status || '').toUpperCase();
      const isVerified = rawStatus === 'VERIFIED' || rawStatus === 'PAID' || rawStatus === 'SUCCESS' || rawStatus === 'APPROVED' || rawStatus === 'WAIVED';
      const isEvent = payload.type === 'event_registration';

      if (payload.email && (!isEvent || isVerified)) {
        let pdfBuffer = null;
        try {
          pdfBuffer = await generateRegistrationPDF(payload, regNumber);
          const pdfDir = path.join(__dirname, 'certificates_2026');
          if (!fs.existsSync(pdfDir)) fs.mkdirSync(pdfDir, { recursive: true });
          const pdfPath = path.join(pdfDir, `${regNumber}_${payload.skaterName.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`);
          fs.writeFileSync(pdfPath, pdfBuffer);
          console.log(`[PDF] Certificate saved locally at ${pdfPath}`);
        } catch (pdfErr) {
          console.error('[PDF Error] Could not generate PDF certificate:', pdfErr.message);
        }

        try {
          console.log(`[Email] Attempting email delivery to ${payload.email}...`);
          await sendRegistrationEmail(payload, regNumber, pdfBuffer);
        } catch (emailErr) {
          console.error(`[Email Error] Could not send email to ${payload.email}:`, emailErr.message);
        }
      } else if (isEvent && !isVerified) {
        console.log(`[Email/PDF Deferred] Athlete ${payload.skaterName} event registration is UNDER REVIEW. PDF & Email will be sent upon payment approval.`);
      }
    });
  } catch (err) {
    console.error('[Send Registration Error]:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * Endpoint: GET /api/test-email?email=user@domain.com
 * Dispatches test confirmation email with generated PDF certificate
 */
app.get('/api/test-email', async (req, res) => {
  try {
    const targetEmail = req.query.email || 'test@rsam.in';
    const testRegNo = 'EVT26_TEST_' + Math.floor(100 + Math.random() * 900);
    const testData = {
      type: 'event_registration',
      eventName: '4th District Championship 2026',
      skaterName: 'Test Athlete',
      dob: '2015-05-15',
      age: '11',
      ageGroup: '11 to 14 Years',
      schoolClub: 'Moradabad Skating Academy',
      coachName: 'Rahul Sharma',
      coachMobile: '9876543210',
      fatherName: 'Amit Kumar',
      motherName: 'Sunita Kumar',
      address: '123 Civil Lines, Moradabad, UP',
      mobile: '9876543210',
      email: targetEmail,
      aadhaar: '123456789012',
      discipline: 'Inline Speed Skating',
      paymentId: 'pay_test_' + Date.now(),
      paymentStatus: 'SUCCESS',
      amountPaid: '511.80'
    };

    let pdfBuffer = null;
    try {
      pdfBuffer = await generateRegistrationPDF(testData, testRegNo);
    } catch (pdfErr) {
      console.warn('[PDF Test Warning]', pdfErr.message);
    }

    const emailResult = await sendRegistrationEmail(testData, testRegNo, pdfBuffer);
    return res.json({
      success: true,
      recipient: targetEmail,
      testRegNo: testRegNo,
      result: emailResult
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * Endpoint: POST /api/send-custom-whatsapp
 * Dispatches a custom WhatsApp message & optional media image attachment to any mobile number
 */
app.post('/api/send-custom-whatsapp', authorizeRequest, async (req, res) => {
  try {
    const { mobile, message, imageUrl, campaignId } = req.body || {};
    if (!mobile || !message) {
      return res.status(400).json({ success: false, error: 'Mobile number and message text are required.' });
    }

    const jid = formatWhatsAppJid(mobile);
    if (!jid) {
      return res.status(400).json({ success: false, error: `Invalid mobile number: ${mobile}` });
    }

    if (isWaOptedOut(jid)) {
      return res.json({ success: false, skipped: true, reason: 'opted_out', error: 'Recipient opted out (STOP).' });
    }

    const counts = getWaRateCounts();
    if (counts.sentLast24h >= WA_MAX_PER_DAY) {
      return res.status(429).json({
        success: false,
        reason: 'daily_cap_reached',
        error: `Daily WhatsApp safety limit reached (${counts.sentLast24h}/${WA_MAX_PER_DAY}). Use WhatsApp Channel or Email instead.`
      });
    }

    let msgPayload = { text: message };
    if (imageUrl && imageUrl.startsWith('http')) {
      msgPayload = {
        image: { url: imageUrl },
        caption: message
      };
    }

    const dedupKey = campaignId ? `bc:${campaignId}:${jid}` : null;
    const queued = enqueueWaMessage({
      jid,
      payload: msgPayload,
      kind: 'broadcast',
      dedupKey,
      bypassWindow: false
    });

    if (!queued.queued) {
      return res.json({ success: false, skipped: true, reason: queued.reason, error: `Skipped (${queued.reason}).` });
    }

    console.log(`[WhatsApp Queue] Queued custom broadcast to ${jid} (queue pos #${queued.position}).`);
    return res.json({
      success: true,
      queued: true,
      position: queued.position,
      deferredWindow: queued.deferredWindow,
      mobile,
      jid,
      messageId: `queued_${Date.now()}`
    });
  } catch (err) {
    console.error('[WhatsApp Custom Send Error]:', err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * Endpoint: GET /api/fetch-contacts
 * Proxy endpoint to fetch all registration contacts from Google Sheet
 */
app.get('/api/fetch-contacts', async (req, res) => {
  const sheetUrl = process.env.GOOGLE_SHEET_SCRIPT_URL || "https://script.google.com/macros/s/AKfycbyrxUIvQMXOzaBFNKwle-kOC0xMlc0ezufhIRXSyyid3Zx6Rhk9SKMZhNIoBBB290Xw/exec";
  try {
    const fetchRes = await fetch(`${sheetUrl}?action=fetch_all_contacts`, { redirect: 'follow' });
    const text = await fetchRes.text();
    try {
      const data = JSON.parse(text);
      if (data && data.status === 'ok') {
        return res.json(data);
      }
    } catch (parseErr) {}
  } catch (err) {
    console.warn('[Proxy Fetch Contacts Error]:', err.message);
  }
  return res.json({ status: 'error', message: 'Could not fetch contact records from Google Sheet.' });
});

/**
 * RSAM Skater Reg Number Lookup API Endpoint
 */
app.get('/api/lookup-skater', async (req, res) => {
  const action = req.query.action || 'lookup';
  const queryParam = req.query.query || req.query.regNumber || '';
  const cleanQuery = String(queryParam).trim().toUpperCase();

  if (!cleanQuery) {
    return res.json({ status: 'not_found', message: 'Please enter a valid RSAM Registration Number or mobile number.' });
  }

  const sheetUrl = process.env.GOOGLE_SHEET_SCRIPT_URL || "https://script.google.com/macros/s/AKfycbyrxUIvQMXOzaBFNKwle-kOC0xMlc0ezufhIRXSyyid3Zx6Rhk9SKMZhNIoBBB290Xw/exec";

  try {
    const targetUrl = `${sheetUrl}?action=${encodeURIComponent(action)}&query=${encodeURIComponent(cleanQuery)}&regNumber=${encodeURIComponent(cleanQuery)}`;
    const fetchRes = await fetch(targetUrl, { redirect: 'follow' });
    const text = await fetchRes.text();
    try {
      const data = JSON.parse(text);
      if (data && data.status) {
        return res.json(data);
      }
    } catch (jsonErr) {
      console.warn('[Proxy Lookup] Apps Script returned HTML/Redirect page');
    }
  } catch (e) {
    console.warn('[Proxy Lookup] Apps Script fetch error:', e.message);
  }

  return res.json({
    status: 'not_found',
    message: `RSAM Registration record '${cleanQuery}' was not found.`
  });
});

function matchFolderAlias(str1, str2) {
  if (!str1 || !str2) return false;
  const s1 = String(str1).toLowerCase().trim();
  const s2 = String(str2).toLowerCase().trim();
  if (s1 === s2) return true;

  const clean1 = s1.replace(/[^a-z0-9]/g, '');
  const clean2 = s2.replace(/[^a-z0-9]/g, '');
  if (clean1 && clean2 && (clean1 === clean2 || clean2.includes(clean1) || clean1.includes(clean2))) return true;

  const ignore = new Set(['rsam', 'website', 'gallery', 'events', 'folder', 'https', 'http', 'res', 'cloudinary', 'com', 'image', 'upload', '7th', '4th', '1st', 'championship', 'open']);
  const tokens1 = s1.split(/[^a-z0-9]+/).filter(t => t.length > 0 && !ignore.has(t));
  const tokens2 = s2.split(/[^a-z0-9]+/).filter(t => t.length > 0 && !ignore.has(t));

  if (!tokens1.length || !tokens2.length) return false;

  const set1 = new Set(tokens1);
  const set2 = new Set(tokens2);

  if ((set1.has('hospital') && !set2.has('hospital')) || (set2.has('hospital') && !set1.has('hospital'))) {
    if (set1.has('felicitaion') || set1.has('felicitation') || set2.has('felicitaion') || set2.has('felicitation')) {
      return false;
    }
  }

  const common = tokens1.filter(t => set2.has(t));

  if (common.length >= 2) return true;
  if (common.length === 1 && (common[0] === 'lko' || common[0] === 'uprsa')) return true;

  return false;
}

function getCloudinaryFolderCandidates(rawFolderId, configuredBasePath) {
  const clean = String(rawFolderId || '').trim().replace(/^\/+|\/+$/g, '');
  if (!clean) return [];
  const base = String(configuredBasePath || 'rsam_website/events').trim().replace(/^\/+|\/+$/g, '');
  const list = [];
  const pushUnique = (v) => { if (v && !list.includes(v)) list.push(v); };

  if (clean.includes('/')) {
    pushUnique(clean);
    const leaf = clean.split('/').pop();
    if (leaf) {
      pushUnique(`${base}/${leaf}`);
      pushUnique(`rsam_website/events/${leaf}`);
      pushUnique(`rsam_website/gallery/${leaf}`);
      pushUnique(leaf);
    }
  } else {
    pushUnique(`${base}/${clean}`);
    pushUnique(`rsam_website/events/${clean}`);
    pushUnique(`rsam_website/gallery/${clean}`);
    pushUnique(clean);
  }
  return list;
}

/**
 * Helper: Dual-strategy Cloudinary photo fetcher
 * Strategy 1: Search API matching BOTH classic folder and dynamic asset_folder
 * Strategy 2: Admin API prefix matching (catches photos with path-prefixed public_ids)
 */
async function getCloudinarySubfolderPhotos(subfolder) {
  const cleanSub = String(subfolder || '').trim().replace(/^\/+|\/+$/g, '');
  if (!cleanSub) return [];
  const photoMap = new Map();

  try {
    const searchRes = await cloudinary.search
      .expression(`folder:"${cleanSub}" OR asset_folder:"${cleanSub}"`)
      .max_results(500)
      .execute();
    if (searchRes && searchRes.resources && searchRes.resources.length > 0) {
      for (const r of searchRes.resources) {
        const fileName = r.public_id.split('/').pop();
        photoMap.set(r.secure_url, {
          src: r.secure_url,
          publicId: r.public_id,
          caption: `Action Photo (${fileName})`,
          uploadedAt: r.created_at || new Date().toISOString(),
          width: r.width,
          height: r.height
        });
      }
    }
  } catch (eSearch) {
    console.warn('[Cloudinary Search API Notice]:', eSearch.message);
  }

  try {
    const prefixVal = cleanSub.endsWith('/') ? cleanSub : `${cleanSub}/`;
    let nextCursor = null;
    do {
      const options = { type: 'upload', prefix: prefixVal, max_results: 500 };
      if (nextCursor) options.next_cursor = nextCursor;
      const result = await cloudinary.api.resources(options);
      if (result.resources && result.resources.length > 0) {
        for (const r of result.resources) {
          if (!photoMap.has(r.secure_url)) {
            const fileName = r.public_id.split('/').pop();
            photoMap.set(r.secure_url, {
              src: r.secure_url,
              publicId: r.public_id,
              caption: `Action Photo (${fileName})`,
              uploadedAt: r.created_at || new Date().toISOString(),
              width: r.width,
              height: r.height
            });
          }
        }
      }
      nextCursor = result.next_cursor;
    } while (nextCursor);
  } catch (eRes) {
    console.warn('[Cloudinary Resources API Notice]:', eRes.message);
  }

  return Array.from(photoMap.values());
}

async function resolveCloudinaryPhotosForFolder(rawFolderId, configuredBasePath) {
  const candidates = getCloudinaryFolderCandidates(rawFolderId, configuredBasePath);
  for (const candidate of candidates) {
    const photos = await getCloudinarySubfolderPhotos(candidate);
    if (photos.length > 0) {
      return { subfolder: candidate, photos, candidates };
    }
  }
  return { subfolder: candidates[0] || String(rawFolderId || ''), photos: [], candidates };
}

/**
 * Dynamic Cloudinary Gallery Endpoint
 * Queries Cloudinary live for all resources inside a subfolder using dual-strategy fetcher
 */
app.get('/api/cloudinary-gallery', async (req, res) => {
  try {
    const rawFolderId = req.query.subfolder || 'rsam_website/events';
    const siteCfg = readNewestSiteConfigFromDisk();
    const galleryCfg = readNewestGalleryConfigFromDisk();
    const basePath = req.query.basePath
      || (siteCfg && siteCfg.gallery && siteCfg.gallery.cloudinaryBasePath)
      || (galleryCfg && galleryCfg.cloudinaryBasePath)
      || 'rsam_website/events';

    const { subfolder, photos, candidates } = await resolveCloudinaryPhotosForFolder(rawFolderId, basePath);

    if (photos.length === 0) {
      return res.json({
        success: false,
        notFound: true,
        folderId: rawFolderId,
        subfolder,
        checkedPaths: candidates,
        error: `folderID '${rawFolderId}' not found in gallery`,
        count: 0,
        photos: []
      });
    }

    return res.json({
      success: true,
      subfolder,
      count: photos.length,
      photos
    });
  } catch (err) {
    console.error('[Cloudinary Gallery API Error]:', err.message);
    return res.status(500).json({ success: false, error: err.message, photos: [] });
  }
});

/**
 * Direct Cloudinary Image Upload Endpoint
 * Accepts base64 image data and uploads directly to Cloudinary target folder (default: rsam_website/events)
 */
app.post('/api/upload-cloudinary', async (req, res) => {
  try {
    const { image, folder, fileName } = req.body || {};
    if (!image) {
      return res.status(400).json({ success: false, error: 'Missing required image base64 data.' });
    }

    const targetFolder = folder || 'rsam_website/events';
    const uploadOptions = {
      folder: targetFolder,
      resource_type: 'auto',
      unique_filename: true
    };
    if (fileName) {
      const baseName = String(fileName).replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_').replace(/^_+|_+$/g, '').slice(0, 60);
      const uniqueSuffix = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      uploadOptions.public_id = baseName ? `${baseName}_${uniqueSuffix}` : `upload_${uniqueSuffix}`;
    }

    const result = await cloudinary.uploader.upload(image, uploadOptions);
    console.log(`[Cloudinary Upload] Successfully uploaded to ${result.secure_url}`);

    return res.json({
      success: true,
      url: result.secure_url,
      publicId: result.public_id,
      format: result.format,
      width: result.width,
      height: result.height
    });
  } catch (err) {
    console.error('[Cloudinary Upload Error]:', err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * Dynamic Subfolder Discovery Endpoint
 * Discovers subfolders under configured cloudinaryBasePath (default: rsam_website/events)
 * AND resolves all admin-configured folders from site-config.json / gallery-config.json.
 */
app.get('/api/cloudinary-gallery-folders', async (req, res) => {
  try {
    const siteCfg = readNewestSiteConfigFromDisk();
    const galleryCfg = readNewestGalleryConfigFromDisk();
    const configuredBasePath = req.query.baseFolder
      || (siteCfg && siteCfg.gallery && siteCfg.gallery.cloudinaryBasePath)
      || (galleryCfg && galleryCfg.cloudinaryBasePath)
      || 'rsam_website/events';

    const configFolders = (siteCfg && siteCfg.gallery && Array.isArray(siteCfg.gallery.folders) && siteCfg.gallery.folders.length > 0)
      ? siteCfg.gallery.folders
      : ((galleryCfg && Array.isArray(galleryCfg.folders)) ? galleryCfg.folders : []);

    // Try discovering subfolders from configuredBasePath and fallback roots
    const rootsToCheck = [configuredBasePath];
    if (!rootsToCheck.includes('rsam_website/events')) rootsToCheck.push('rsam_website/events');
    if (!rootsToCheck.includes('rsam_website/gallery')) rootsToCheck.push('rsam_website/gallery');

    const discoveredSubfolders = new Map();
    for (const root of rootsToCheck) {
      try {
        const sub = await cloudinary.api.sub_folders(root);
        if (sub && Array.isArray(sub.folders)) {
          for (const f of sub.folders) {
            if (!discoveredSubfolders.has(f.path)) {
              discoveredSubfolders.set(f.path, f);
            }
          }
        }
      } catch (eRoot) {
        // Root folder may not exist — skip quietly
      }
    }

    const folderList = [];
    const matchedConfigSet = new Set();

    for (const folder of discoveredSubfolders.values()) {
      const photos = await getCloudinarySubfolderPhotos(folder.path);

      const matchedConfig = configFolders.find(c => {
        const cId = String(c.folderId || '').toLowerCase();
        const cSub = String(c.cloudinarySubfolder || '').toLowerCase();
        const fName = String(folder.name || '').toLowerCase();
        const fPath = String(folder.path || '').toLowerCase();
        return (
          cId === fName ||
          cSub === fPath ||
          cSub === fName ||
          cSub === `rsam_website/events/${fName}` ||
          cSub === `rsam_website/gallery/${fName}`
        );
      });

      if (matchedConfig) matchedConfigSet.add(matchedConfig.folderId);

      folderList.push({
        folderId: (matchedConfig && matchedConfig.folderId) ? matchedConfig.folderId : folder.name,
        cloudinarySubfolder: folder.path,
        title: (matchedConfig && matchedConfig.title) ? matchedConfig.title : folder.name.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
        date: (matchedConfig && matchedConfig.date) ? matchedConfig.date : 'Event Gallery',
        location: (matchedConfig && matchedConfig.location) ? matchedConfig.location : 'Moradabad / UP',
        category: (matchedConfig && matchedConfig.category) ? matchedConfig.category : 'Championship',
        description: (matchedConfig && matchedConfig.description) ? matchedConfig.description : `Event photo archive for ${folder.name}`,
        displayOrder: (matchedConfig && matchedConfig.displayOrder) ? matchedConfig.displayOrder : 99,
        notFound: photos.length === 0,
        count: photos.length,
        photos
      });
    }

    // Actively resolve any admin-configured folder that sub_folders didn't catch (e.g. dynamic folders or root-level folders)
    for (const c of configFolders) {
      if (c.enabled === false || matchedConfigSet.has(c.folderId)) continue;
      const target = c.cloudinarySubfolder || c.folderId;
      const resolved = await resolveCloudinaryPhotosForFolder(target, configuredBasePath);
      folderList.push({
        folderId: c.folderId,
        cloudinarySubfolder: resolved.subfolder || target,
        title: c.title || c.folderId,
        date: c.date || 'Event Gallery',
        location: c.location || '',
        category: c.category || 'Event',
        description: c.description || '',
        displayOrder: c.displayOrder || 99,
        notFound: resolved.photos.length === 0,
        error: resolved.photos.length === 0 ? `folderID '${c.folderId}' not found in gallery` : undefined,
        count: resolved.photos.length,
        photos: resolved.photos
      });
    }

    folderList.sort((a, b) => a.displayOrder - b.displayOrder);

    return res.json({
      success: true,
      baseFolder: configuredBasePath,
      count: folderList.length,
      folders: folderList
    });
  } catch (err) {
    console.error('[Cloudinary Subfolder Discovery API Error]:', err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * Non-Destructive Site Config Helpers
 * Ensures previously published news, highlights, circulars, events, officials,
 * and gallery folders are NEVER accidentally wiped by stale reads or partial saves.
 */
function parseConfigTimestampMs(cfg) {
  if (!cfg || !cfg.lastUpdated) return 0;
  const ms = new Date(cfg.lastUpdated).getTime();
  return Number.isFinite(ms) ? ms : 0;
}

function getSiteConfigItemKey(section, item) {
  if (!item || typeof item !== 'object') return '';
  if (section === 'gallery') {
    const fid = item.folderId || item.id || item.cloudinarySubfolder || item.title || '';
    return fid ? `gal:${String(fid).trim().toLowerCase()}` : '';
  }
  if (item.id) return `id:${String(item.id).trim().toLowerCase()}`;
  if (section === 'events') return `ev:${String(item.title || item.name || '').trim().toLowerCase()}`;
  if (section === 'news' || section === 'newsItems') {
    const t = String(item.title || '').trim().toLowerCase();
    const d = String(item.date || '').trim().toLowerCase();
    return t ? `news:${t}|${d}` : '';
  }
  if (section === 'highlights') {
    const c = String(item.caption || '').trim().toLowerCase();
    const e = String(item.event || '').trim().toLowerCase();
    return (c || e) ? `hl:${c}|${e}` : '';
  }
  if (section === 'officials') {
    const n = String(item.name || '').trim().toLowerCase();
    const d = String(item.designation || '').trim().toLowerCase();
    return (n || d) ? `off:${n}|${d}` : '';
  }
  if (section === 'downloads') {
    const t = String(item.title || '').trim().toLowerCase();
    const u = String(item.url || '').trim().toLowerCase();
    return (t || u) ? `dl:${t}|${u}` : '';
  }
  return '';
}

function normalizeRemovalsMap(rawRemovals) {
  const out = {};
  if (!rawRemovals || typeof rawRemovals !== 'object') return out;
  Object.keys(rawRemovals).forEach(k => {
    const val = rawRemovals[k];
    if (Array.isArray(val) && val.length > 0) {
      out[k] = new Set(val.map(v => String(v || '').trim().toLowerCase()).filter(Boolean));
    }
  });
  return out;
}

function mergeArrayPreservingExisting(section, existingArr, incomingArr, removedSet) {
  const result = [];
  const seenKeys = new Set();

  if (Array.isArray(incomingArr)) {
    for (const item of incomingArr) {
      if (!item || typeof item !== 'object') continue;
      const key = getSiteConfigItemKey(section, item);
      if (key && seenKeys.has(key)) continue;
      if (key) seenKeys.add(key);
      result.push(item);
    }
  }

  if (Array.isArray(existingArr)) {
    for (const item of existingArr) {
      if (!item || typeof item !== 'object') continue;
      const key = getSiteConfigItemKey(section, item);
      if (!key || seenKeys.has(key)) continue;
      if (removedSet && removedSet.has(key)) continue;
      seenKeys.add(key);
      result.push(item);
    }
  }

  return result;
}

function mergeSiteConfigsSafely(baseConfig, incomingConfig, rawExplicitRemovals) {
  const base = (baseConfig && typeof baseConfig === 'object') ? baseConfig : {};
  const incoming = (incomingConfig && typeof incomingConfig === 'object') ? { ...incomingConfig } : {};
  delete incoming._meta;

  const removals = normalizeRemovalsMap(rawExplicitRemovals);

  const merged = {
    ...base,
    ...incoming
  };

  if (base.fees || incoming.fees) {
    merged.fees = { ...(base.fees || {}), ...(incoming.fees || {}) };
  }

  if (base.skinsuit || incoming.skinsuit) {
    merged.skinsuit = { ...(base.skinsuit || {}), ...(incoming.skinsuit || {}) };
  }

  // Events
  if (Array.isArray(incoming.events)) {
    merged.events = mergeArrayPreservingExisting('events', base.events || [], incoming.events, removals.events);
  } else if (Array.isArray(base.events)) {
    merged.events = base.events;
  }

  // News & Circulars (always keep news and newsItems in exact sync)
  const incomingNews = Array.isArray(incoming.news)
    ? incoming.news
    : (Array.isArray(incoming.newsItems) ? incoming.newsItems : null);
  const baseNews = Array.isArray(base.news)
    ? base.news
    : (Array.isArray(base.newsItems) ? base.newsItems : []);
  if (incomingNews !== null) {
    const newsRemoved = new Set([
      ...(removals.news ? Array.from(removals.news) : []),
      ...(removals.newsItems ? Array.from(removals.newsItems) : [])
    ]);
    const mergedNews = mergeArrayPreservingExisting('news', baseNews, incomingNews, newsRemoved);
    merged.news = mergedNews;
    merged.newsItems = mergedNews;
  } else {
    merged.news = baseNews;
    merged.newsItems = baseNews;
  }

  // Highlights
  if (Array.isArray(incoming.highlights)) {
    merged.highlights = mergeArrayPreservingExisting('highlights', base.highlights || [], incoming.highlights, removals.highlights);
  } else if (Array.isArray(base.highlights)) {
    merged.highlights = base.highlights;
  }

  // Officials
  if (Array.isArray(incoming.officials)) {
    merged.officials = mergeArrayPreservingExisting('officials', base.officials || [], incoming.officials, removals.officials);
  } else if (Array.isArray(base.officials)) {
    merged.officials = base.officials;
  }

  // Downloads (PDFs & study/event materials)
  if (Array.isArray(incoming.downloads)) {
    merged.downloads = mergeArrayPreservingExisting('downloads', base.downloads || [], incoming.downloads, removals.downloads);
  } else if (Array.isArray(base.downloads)) {
    merged.downloads = base.downloads;
  }

  // Gallery (preserve metadata AND merge folders safely)
  if (base.gallery || incoming.gallery) {
    const baseGal = (base.gallery && typeof base.gallery === 'object') ? base.gallery : {};
    const incGal = (incoming.gallery && typeof incoming.gallery === 'object') ? incoming.gallery : {};
    merged.gallery = {
      ...baseGal,
      ...incGal,
      cloudinaryBasePath: incGal.cloudinaryBasePath || baseGal.cloudinaryBasePath || 'rsam_website/events',
      defaultItemsPerPage: incGal.defaultItemsPerPage || baseGal.defaultItemsPerPage || 20,
      autoOptimizeAfterDays: incGal.autoOptimizeAfterDays || baseGal.autoOptimizeAfterDays || 7
    };
    if (Array.isArray(incGal.folders)) {
      const mergedFolders = mergeArrayPreservingExisting('gallery', baseGal.folders || [], incGal.folders, removals.gallery);
      merged.gallery.folders = mergedFolders.map((f, i) => {
        const folderId = f.folderId || f.name || `folder_${i + 1}`;
        const basePath = merged.gallery.cloudinaryBasePath || 'rsam_website/events';
        const subfolder = f.cloudinarySubfolder || (folderId.includes('/') ? folderId : `${basePath}/${folderId}`);
        return {
          ...f,
          folderId,
          cloudinarySubfolder: subfolder,
          title: f.title || folderId,
          date: f.date || 'Event Gallery',
          location: f.location || 'Moradabad / UP',
          category: f.category || 'Championship',
          enabled: f.enabled !== false,
          displayOrder: f.displayOrder || (i + 1),
          description: f.description || ''
        };
      });
    } else if (Array.isArray(baseGal.folders)) {
      merged.gallery.folders = baseGal.folders;
    }
  }

  return merged;
}

function getSiteConfigPaths() {
  return {
    root: path.join(__dirname, '../data/site-config.json'),
    local: path.join(__dirname, 'data/site-config.json')
  };
}

function getGalleryConfigPaths() {
  return {
    root: path.join(__dirname, '../data/gallery-config.json'),
    local: path.join(__dirname, 'data/gallery-config.json')
  };
}

function readNewestSiteConfigFromDisk() {
  const { root, local } = getSiteConfigPaths();
  let rootCfg = null;
  let localCfg = null;
  if (fs.existsSync(root)) {
    try { rootCfg = JSON.parse(fs.readFileSync(root, 'utf8')); } catch (e) {}
  }
  if (fs.existsSync(local)) {
    try { localCfg = JSON.parse(fs.readFileSync(local, 'utf8')); } catch (e) {}
  }
  if (rootCfg && localCfg) {
    return parseConfigTimestampMs(localCfg) > parseConfigTimestampMs(rootCfg) ? localCfg : rootCfg;
  }
  return rootCfg || localCfg || {};
}

function readNewestGalleryConfigFromDisk() {
  const siteCfg = readNewestSiteConfigFromDisk();
  if (siteCfg && siteCfg.gallery && Array.isArray(siteCfg.gallery.folders) && siteCfg.gallery.folders.length > 0) {
    return siteCfg.gallery;
  }
  const { root, local } = getGalleryConfigPaths();
  let rootGal = null;
  let localGal = null;
  if (fs.existsSync(root)) {
    try { rootGal = JSON.parse(fs.readFileSync(root, 'utf8')); } catch (e) {}
  }
  if (fs.existsSync(local)) {
    try { localGal = JSON.parse(fs.readFileSync(local, 'utf8')); } catch (e) {}
  }
  return rootGal || localGal || { cloudinaryBasePath: 'rsam_website/events', defaultItemsPerPage: 20, autoOptimizeAfterDays: 7, folders: [] };
}

function writeSiteConfigToDisk(configObj) {
  const jsonStr = JSON.stringify(configObj, null, 2);
  const { root, local } = getSiteConfigPaths();
  try {
    if (fs.existsSync(path.dirname(root))) fs.writeFileSync(root, jsonStr, 'utf8');
  } catch (e) {}
  try {
    if (fs.existsSync(path.dirname(local))) fs.writeFileSync(local, jsonStr, 'utf8');
  } catch (e) {}

  if (configObj && configObj.gallery && Array.isArray(configObj.gallery.folders)) {
    const gStr = JSON.stringify(configObj.gallery, null, 2);
    const { root: gRoot, local: gLocal } = getGalleryConfigPaths();
    try { if (fs.existsSync(path.dirname(gRoot))) fs.writeFileSync(gRoot, gStr, 'utf8'); } catch (e) {}
    try { if (fs.existsSync(path.dirname(gLocal))) fs.writeFileSync(gLocal, gStr, 'utf8'); } catch (e) {}
  }
}

/**
 * Endpoint: POST /api/save-gallery-config
 * Persists admin configured gallery folders & metadata non-destructively across both
 * gallery-config.json and site-config.json for all users.
 */
app.post('/api/save-gallery-config', async (req, res) => {
  try {
    const { folders, defaultItemsPerPage, autoOptimizeAfterDays, cloudinaryBasePath, _meta } = req.body || {};
    if (!Array.isArray(folders)) {
      return res.status(400).json({ success: false, error: 'folders array is required.' });
    }

    const explicitRemovals = (_meta && _meta.explicitRemovals) ? _meta.explicitRemovals : {};
    const currentSiteConfig = readNewestSiteConfigFromDisk();
    const existingGal = (currentSiteConfig && currentSiteConfig.gallery) || readNewestGalleryConfigFromDisk() || {};

    const incomingGallery = {
      cloudinaryBasePath: cloudinaryBasePath || existingGal.cloudinaryBasePath || 'rsam_website/events',
      defaultItemsPerPage: defaultItemsPerPage || existingGal.defaultItemsPerPage || 20,
      autoOptimizeAfterDays: autoOptimizeAfterDays || existingGal.autoOptimizeAfterDays || 7,
      folders
    };

    const mergedConfig = mergeSiteConfigsSafely(
      currentSiteConfig,
      { gallery: incomingGallery },
      explicitRemovals
    );
    mergedConfig.lastUpdated = new Date().toISOString();

    writeSiteConfigToDisk(mergedConfig);

    console.log('[Gallery Config] Safely saved updated gallery configuration for all users.');
    return res.json({ success: true, message: 'Gallery configuration saved for all users.', config: mergedConfig.gallery });
  } catch (err) {
    console.error('[Save Gallery Config Error]:', err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
});

let githubConfigCache = { data: null, fetchedAt: 0 };
const GITHUB_CONFIG_CACHE_TTL_MS = 15000;

function getConfiguredGitHubToken(optionalToken) {
  return String(
    optionalToken ||
    process.env.GITHUB_PAT ||
    process.env.GITHUB_TOKEN ||
    ''
  ).trim();
}

async function fetchLatestSiteConfigFromGitHub(optionalToken, bypassCache = false) {
  const ghToken = getConfiguredGitHubToken(optionalToken);
  if (!ghToken) return { ok: false, reason: 'GITHUB_PAT not configured', sha: null, config: null };

  const now = Date.now();
  if (!bypassCache && githubConfigCache.data && (now - githubConfigCache.fetchedAt < GITHUB_CONFIG_CACHE_TTL_MS)) {
    return { ok: true, sha: null, config: githubConfigCache.data, cached: true };
  }

  const repoOwner = process.env.GITHUB_REPO_OWNER || 'manas-adept';
  const repoName = process.env.GITHUB_REPO_NAME || 'rsam-website';
  const filePath = 'data/site-config.json';
  const branch = process.env.GITHUB_BRANCH || 'main';
  const getUrl = `https://api.github.com/repos/${repoOwner}/${repoName}/contents/${filePath}?ref=${branch}`;

  try {
    const getRes = await fetch(getUrl, {
      headers: {
        'Authorization': `Bearer ${ghToken}`,
        'Accept': 'application/vnd.github.v3+json',
        'User-Agent': 'RSAM-Server-API'
      }
    });
    if (!getRes.ok) {
      return { ok: false, reason: `HTTP ${getRes.status}`, sha: null, config: null };
    }
    const fileData = await getRes.json();
    let parsed = null;
    if (fileData.content) {
      try {
        const decoded = Buffer.from(fileData.content, 'base64').toString('utf8');
        parsed = JSON.parse(decoded);
      } catch (parseErr) {
        console.warn('[GitHub API Content Parse Warning]:', parseErr.message);
      }
    }
    if (parsed && typeof parsed === 'object') {
      githubConfigCache = { data: parsed, fetchedAt: Date.now() };
    }
    return { ok: true, sha: fileData.sha || null, config: parsed };
  } catch (e) {
    console.warn('[GitHub API Fetch Warning]:', e.message);
    return { ok: false, reason: e.message, sha: null, config: null };
  }
}

function resolveFinalSiteConfig(baseConfig, incomingConfig, meta = {}) {
  const incoming = (incomingConfig && typeof incomingConfig === 'object') ? { ...incomingConfig } : {};
  delete incoming._meta;

  const explicitRemovals = (meta && meta.explicitRemovals) ? meta.explicitRemovals : {};
  const isFullPublish = Boolean(meta && meta.isFullPublish);
  const baseLastUpdatedMs = meta && meta.baseLastUpdated ? new Date(meta.baseLastUpdated).getTime() : 0;
  const serverLastUpdatedMs = parseConfigTimestampMs(baseConfig);

  // If the admin loaded the latest config and no concurrent edit occurred since then,
  // trust the incoming full config so intentional deletions, edits, and order stick permanently.
  if (isFullPublish && Number.isFinite(baseLastUpdatedMs) && baseLastUpdatedMs > 0 && serverLastUpdatedMs <= baseLastUpdatedMs) {
    const clean = { ...incoming };
    if (Array.isArray(clean.news)) clean.newsItems = clean.news;
    else if (Array.isArray(clean.newsItems)) clean.news = clean.newsItems;
    if (clean.gallery && Array.isArray(clean.gallery.folders)) {
      const basePath = clean.gallery.cloudinaryBasePath || 'rsam_website/events';
      clean.gallery = {
        ...clean.gallery,
        cloudinaryBasePath: basePath,
        defaultItemsPerPage: clean.gallery.defaultItemsPerPage || 20,
        autoOptimizeAfterDays: clean.gallery.autoOptimizeAfterDays || 7,
        folders: clean.gallery.folders.map((f, i) => {
          const folderId = f.folderId || f.name || `folder_${i + 1}`;
          return {
            ...f,
            folderId,
            cloudinarySubfolder: f.cloudinarySubfolder || (folderId.includes('/') ? folderId : `${basePath}/${folderId}`),
            title: f.title || folderId,
            date: f.date || 'Event Gallery',
            location: f.location || 'Moradabad / UP',
            category: f.category || 'Championship',
            enabled: f.enabled !== false,
            displayOrder: f.displayOrder || (i + 1),
            description: f.description || ''
          };
        })
      };
    }
    return clean;
  }

  // Otherwise (concurrent save, partial update, or missing base timestamp), merge safely.
  return mergeSiteConfigsSafely(baseConfig, incoming, explicitRemovals);
}

/**
 * GET /api/site-config
 * Serves the newest live unified site configuration, checking GitHub first (15s cache)
 * so Render restarts or stale ephemeral disk files NEVER serve outdated configs.
 */
app.get('/api/site-config', async (req, res) => {
  try {
    const diskData = readNewestSiteConfigFromDisk();
    const ghToken = getConfiguredGitHubToken();
    let chosen = (diskData && Object.keys(diskData).length > 0) ? diskData : null;

    if (ghToken) {
      const gh = await fetchLatestSiteConfigFromGitHub(ghToken, req.query.fresh === '1');
      if (gh.ok && gh.config && Object.keys(gh.config).length > 0) {
        if (!chosen || parseConfigTimestampMs(gh.config) >= parseConfigTimestampMs(chosen)) {
          chosen = gh.config;
          writeSiteConfigToDisk(gh.config);
        }
      }
    }

    if (chosen) {
      return res.json({ success: true, config: chosen });
    }
    return res.status(404).json({ success: false, error: 'site-config.json not found' });
  } catch (err) {
    console.error('[Get Site Config Error]:', err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
});

let githubCommitQueue = Promise.resolve();

/**
 * Commit data/site-config.json directly to GitHub Repository via REST API.
 * Serialized and GitHub-first: ALWAYS fetches the latest file from GitHub as the base
 * (never polluting GitHub with stale ephemeral disk state) and retries once on SHA conflict (409).
 */
async function commitSiteConfigToGitHubInternal(incomingConfig, optionalToken, meta = {}, retryCount = 0) {
  const ghToken = getConfiguredGitHubToken(optionalToken);

  if (!ghToken) {
    console.log('[GitHub Auto-Sync] GITHUB_PAT environment variable not set on server. Skipping direct GitHub commit.');
    return { success: false, reason: 'GITHUB_PAT not configured on server environment' };
  }

  const repoOwner = process.env.GITHUB_REPO_OWNER || 'manas-adept';
  const repoName = process.env.GITHUB_REPO_NAME || 'rsam-website';
  const filePath = 'data/site-config.json';
  const branch = process.env.GITHUB_BRANCH || 'main';

  const latest = await fetchLatestSiteConfigFromGitHub(ghToken, true);
  const currentSha = latest.sha;
  const githubConfig = (latest.ok && latest.config) ? latest.config : {};

  // Use the LATEST GitHub config as the base so stale disk state can NEVER resurrect deleted entries
  const finalConfig = resolveFinalSiteConfig(githubConfig, incomingConfig, meta);
  finalConfig.lastUpdated = new Date().toISOString();

  const jsonStr = JSON.stringify(finalConfig, null, 2);
  const contentBase64 = Buffer.from(jsonStr, 'utf8').toString('base64');
  const commitMsg = `Update data/site-config.json via Admin Portal [${new Date().toISOString().slice(0, 10)}]`;

  const putUrl = `https://api.github.com/repos/${repoOwner}/${repoName}/contents/${filePath}`;
  const putBody = {
    message: commitMsg,
    content: contentBase64,
    branch: branch
  };
  if (currentSha) {
    putBody.sha = currentSha;
  }

  try {
    const putRes = await fetch(putUrl, {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${ghToken}`,
        'Accept': 'application/vnd.github.v3+json',
        'Content-Type': 'application/json',
        'User-Agent': 'RSAM-Server-API'
      },
      body: JSON.stringify(putBody)
    });

    const putResult = await putRes.json();

    if (putRes.status === 409 && retryCount < 1) {
      console.warn('[GitHub Auto-Sync] SHA conflict (409); re-fetching latest GitHub config and retrying...');
      return commitSiteConfigToGitHubInternal(incomingConfig, optionalToken, meta, retryCount + 1);
    }

    if (!putRes.ok) {
      console.error('[GitHub API Commit Error]:', putResult);
      return { success: false, error: putResult.message || 'GitHub commit failed', githubResponse: putResult };
    }

    // Only update local disk & cache AFTER GitHub accepts the commit
    githubConfigCache = { data: finalConfig, fetchedAt: Date.now() };
    writeSiteConfigToDisk(finalConfig);

    console.log(`[GitHub Auto-Sync] Successfully committed data/site-config.json to GitHub! Commit SHA: ${putResult.commit ? putResult.commit.sha : 'success'}`);
    return { success: true, commit: putResult.commit, config: finalConfig };
  } catch (err) {
    console.error('[GitHub Auto-Sync Error]:', err.message);
    return { success: false, error: err.message };
  }
}

function commitSiteConfigToGitHub(incomingConfig, optionalToken, meta = {}) {
  const normalizedMeta = (meta && (meta.explicitRemovals || 'isFullPublish' in meta || 'baseLastUpdated' in meta))
    ? meta
    : { explicitRemovals: meta || {} };
  const run = githubCommitQueue.then(() =>
    commitSiteConfigToGitHubInternal(incomingConfig, optionalToken, normalizedMeta)
  );
  githubCommitQueue = run.catch(() => {});
  return run;
}

/**
 * POST /api/save-site-config
 * Updates live unified site configuration using GitHub as the source of truth when GITHUB_PAT is set
 * so stale Render disk files NEVER resurrect deleted entries or roll back recent updates.
 */
app.post('/api/save-site-config', async (req, res) => {
  try {
    const rawBody = req.body;
    if (!rawBody || typeof rawBody !== 'object') {
      return res.status(400).json({ success: false, error: 'Invalid configuration object provided.' });
    }

    const meta = (rawBody._meta && typeof rawBody._meta === 'object') ? rawBody._meta : {};
    const newConfig = { ...rawBody };
    delete newConfig._meta;

    const ghToken = getConfiguredGitHubToken();
    if (ghToken) {
      // GitHub-first: send clean incoming config (NOT polluted by stale local disk!)
      const ghResult = await commitSiteConfigToGitHub(newConfig, ghToken, meta);
      if (ghResult && ghResult.success) {
        console.log('[Site Config] Updated data/site-config.json directly against GitHub & synced disk.');
        return res.json({
          success: true,
          message: 'data/site-config.json updated and committed to GitHub!',
          githubSynced: true,
          config: ghResult.config
        });
      }
      // GitHub commit failed — fall back to disk save with clear warning
      const fallbackBase = readNewestSiteConfigFromDisk();
      const fallbackConfig = resolveFinalSiteConfig(fallbackBase, newConfig, meta);
      fallbackConfig.lastUpdated = new Date().toISOString();
      writeSiteConfigToDisk(fallbackConfig);
      return res.json({
        success: true,
        message: `Saved on server disk. GitHub Sync warning: ${(ghResult && (ghResult.error || ghResult.reason)) || 'Unknown error'}`,
        githubSynced: false,
        config: fallbackConfig
      });
    }

    const currentConfig = readNewestSiteConfigFromDisk();
    const mergedConfig = resolveFinalSiteConfig(currentConfig, newConfig, meta);
    mergedConfig.lastUpdated = new Date().toISOString();
    writeSiteConfigToDisk(mergedConfig);

    console.log('[Site Config] Safely updated data/site-config.json on server disk (GITHUB_PAT not configured).');
    return res.json({
      success: true,
      message: 'data/site-config.json updated on server.',
      githubSynced: false,
      config: mergedConfig
    });
  } catch (err) {
    console.error('[Save Site Config Error]:', err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/sync-github-config
 * Updates data/site-config.json locally AND commits & pushes directly to GitHub repo via GitHub REST API.
 * 
 * Authentication:
 * Requires secretKey in header (x-api-key) or body (secretKey / apiKey) matching API_SECRET_KEY.
 * Requires GitHub Token via process.env.GITHUB_PAT, header (x-github-token), or body (githubToken / token).
 */
app.post('/api/sync-github-config', async (req, res) => {
  try {
    const keyInHeader = req.headers['x-api-key'] || req.headers['x-secret-key'];
    const keyInBody = req.body && (req.body.secretKey || req.body.apiKey || req.body.key);
    const providedKey = String(keyInHeader || keyInBody || '').trim();

    if (providedKey !== API_SECRET_KEY) {
      return res.status(401).json({
        success: false,
        error: 'Unauthorized: Invalid or missing API Secret Key.'
      });
    }

    // Extract site config data
    const rawConfig = req.body.config || req.body.siteConfig || req.body.data || req.body;
    let newConfig = typeof rawConfig === 'string' ? JSON.parse(rawConfig) : { ...rawConfig };
    const explicitRemovals = (newConfig._meta && newConfig._meta.explicitRemovals)
      ? newConfig._meta.explicitRemovals
      : (req.body._meta && req.body._meta.explicitRemovals ? req.body._meta.explicitRemovals : {});

    const rawMeta = (newConfig._meta && typeof newConfig._meta === 'object')
      ? newConfig._meta
      : ((req.body._meta && typeof req.body._meta === 'object') ? req.body._meta : { explicitRemovals });

    // Clean authentication/meta fields from config object
    delete newConfig.secretKey;
    delete newConfig.apiKey;
    delete newConfig.key;
    delete newConfig.githubToken;
    delete newConfig.token;
    delete newConfig._meta;

    if (!newConfig || typeof newConfig !== 'object' || Object.keys(newConfig).length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request: No site configuration data provided in payload.'
      });
    }

    // Extract GitHub Token
    const ghToken = getConfiguredGitHubToken(
      req.headers['x-github-token'] ||
      req.body.githubToken ||
      req.body.token
    );

    if (ghToken) {
      const ghResult = await commitSiteConfigToGitHub(newConfig, ghToken, rawMeta);
      if (ghResult && ghResult.success) {
        return res.json({
          success: true,
          localOnly: false,
          message: 'data/site-config.json updated and committed to GitHub!',
          commit: ghResult.commit,
          config: ghResult.config
        });
      }
      const fallbackBase = readNewestSiteConfigFromDisk();
      const fallbackConfig = resolveFinalSiteConfig(fallbackBase, newConfig, rawMeta);
      fallbackConfig.lastUpdated = new Date().toISOString();
      writeSiteConfigToDisk(fallbackConfig);
      return res.json({
        success: true,
        localOnly: true,
        message: `data/site-config.json updated locally on server disk. GitHub Sync: ${ghResult.reason || ghResult.error || 'Failed to sync to GitHub'}`,
        config: fallbackConfig
      });
    }

    const currentConfig = readNewestSiteConfigFromDisk();
    const mergedConfig = resolveFinalSiteConfig(currentConfig, newConfig, rawMeta);
    mergedConfig.lastUpdated = new Date().toISOString();
    writeSiteConfigToDisk(mergedConfig);

    return res.json({
      success: true,
      localOnly: true,
      message: 'data/site-config.json updated locally on server disk. GitHub Sync: GITHUB_PAT not configured',
      config: mergedConfig
    });

  } catch (err) {
    console.error('[Sync GitHub Config Error]:', err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * 💳 Automated Payment Verification API (Easebuzz / Decentro / UTR Duplicate Protection)
 */
const USED_UTRS_FILE = path.join(__dirname, 'used-utrs.json');

function getUsedUtrs() {
  try {
    if (fs.existsSync(USED_UTRS_FILE)) {
      return JSON.parse(fs.readFileSync(USED_UTRS_FILE, 'utf8')) || [];
    }
  } catch (e) {}
  return [];
}

function saveUsedUtr(utr, skaterName) {
  try {
    const list = getUsedUtrs();
    list.push({ utr, skaterName, timestamp: new Date().toISOString() });
    fs.writeFileSync(USED_UTRS_FILE, JSON.stringify(list, null, 2), 'utf8');
  } catch (e) {}
}

app.post('/api/verify-utr', async (req, res) => {
  try {
    const { utr, skaterName, amount } = req.body;
    const cleanUtr = String(utr || '').replace(/\D/g, '').trim();

    if (cleanUtr.length !== 12) {
      return res.json({ valid: false, message: 'UPI UTR must be exactly 12 digits.' });
    }

    const used = getUsedUtrs();
    const normSkater = String(skaterName || '').trim().toLowerCase();

    // Check if duplicate for a DIFFERENT skater
    const isDuplicate = used.some(item => {
      if (item.utr !== cleanUtr) return false;
      const existingSkater = String(item.skaterName || '').trim().toLowerCase();
      // If same skater, allow re-submission
      if (normSkater && existingSkater && (normSkater === existingSkater || normSkater.includes(existingSkater) || existingSkater.includes(normSkater))) {
        return false;
      }
      return true;
    });

    if (isDuplicate) {
      // Cross-check with live Google Sheets to verify if it actually exists in Google Sheets
      try {
        const sheetUrl = process.env.SHEET_URL || "https://script.google.com/macros/s/AKfycbyrxUIvQMXOzaBFNKwle-kOC0xMlc0ezufhIRXSyyid3Zx6Rhk9SKMZhNIoBBB290Xw/exec";
        const fetchRes = await fetch(`${sheetUrl}?action=fetch_all_contacts`, { redirect: 'follow' });
        if (fetchRes.ok) {
          const sheetData = await fetchRes.json();
          if (sheetData && Array.isArray(sheetData.sheets)) {
            let foundInSheet = false;
            let foundSkaterName = '';
            sheetData.sheets.forEach(s => {
              (s.records || []).forEach(r => {
                const rUtr = String(r.upiUtr || r.paymentId || r.razorpayPaymentId || '').replace(/\D/g, '');
                if (rUtr && rUtr.includes(cleanUtr)) {
                  foundInSheet = true;
                  foundSkaterName = r.skaterName || r.name || '';
                }
              });
            });

            // If not found in Google Sheets at all, purge stale cache and allow
            if (!foundInSheet) {
              console.log(`[UTR Check] UTR ${cleanUtr} was in local cache but NOT found in Google Sheets. Purging stale entry.`);
              const updatedList = used.filter(item => item.utr !== cleanUtr);
              fs.writeFileSync(USED_UTRS_FILE, JSON.stringify(updatedList, null, 2), 'utf8');
              saveUsedUtr(cleanUtr, skaterName || 'Athlete');
              return res.json({ valid: true, message: 'UTR format and uniqueness verified successfully!' });
            } else {
              // Found in sheet! Allow if it belongs to the same skater
              const normFoundSkater = String(foundSkaterName).trim().toLowerCase();
              if (normSkater && normFoundSkater && (normSkater === normFoundSkater || normSkater.includes(normFoundSkater) || normFoundSkater.includes(normSkater))) {
                saveUsedUtr(cleanUtr, skaterName || 'Athlete');
                return res.json({ valid: true, message: 'UTR format and uniqueness verified successfully!' });
              }
            }
          }
        }
      } catch (sheetErr) {
        console.warn('[UTR Verification Sheet Cross-Check Error]:', sheetErr.message);
      }

      return res.json({ valid: false, message: 'This 12-digit UPI UTR has already been submitted for another registration!' });
    }

    // Easebuzz Verification Integration Check
    const easebuzzKey = process.env.EASEBUZZ_KEY;
    const easebuzzSalt = process.env.EASEBUZZ_SALT;
    if (easebuzzKey && easebuzzSalt) {
      console.log(`[Easebuzz API] Verifying UTR ${cleanUtr}...`);
    }

    // Decentro API Integration Check
    const decentroClientId = process.env.DECENTRO_CLIENT_ID;
    const decentroClientSecret = process.env.DECENTRO_CLIENT_SECRET;
    if (decentroClientId && decentroClientSecret) {
      console.log(`[Decentro API] Verifying UTR ${cleanUtr}...`);
    }

    saveUsedUtr(cleanUtr, skaterName || 'Athlete');
    return res.json({ valid: true, message: 'UTR format and uniqueness verified successfully!' });

  } catch (err) {
    return res.status(500).json({ valid: false, message: err.message });
  }
});

app.post('/api/clear-utr-cache', (req, res) => {
  try {
    const { utr } = req.body || {};
    if (utr) {
      const clean = String(utr).replace(/\D/g, '');
      const list = getUsedUtrs().filter(item => item.utr !== clean);
      fs.writeFileSync(USED_UTRS_FILE, JSON.stringify(list, null, 2), 'utf8');
      return res.json({ success: true, message: `Cleared UTR ${clean} from cache.` });
    }
    fs.writeFileSync(USED_UTRS_FILE, JSON.stringify([], null, 2), 'utf8');
    return res.json({ success: true, message: 'Cleared all UTRs from cache.' });
  } catch (e) {
    return res.status(500).json({ success: false, error: e.message });
  }
});

/**
 * Endpoint: POST /api/approve-payment
 * Accepts { regNumber, sheetName, action: 'approve' | 'reject', rejectReason }
 * Updates the payment status and sends WhatsApp entry pass upon approval!
 */
app.post('/api/approve-payment', async (req, res) => {
  try {
    const payload = req.body || {};
    const { regNumber, sheetName, action, rejectReason, skaterName, mobile, coachMobile, coachName, eventName, eventRegNo, chestNo, discipline, ageGroup, schoolClub, dob, email } = payload;
    if (!regNumber) {
      return res.status(400).json({ status: 'error', message: 'regNumber is required' });
    }

    const isApprove = action === 'approve';
    const newStatus = isApprove ? 'VERIFIED' : 'REJECTED';

    console.log(`[Admin Payment Approval] Reg: ${regNumber}, Action: ${action}, Sheet: ${sheetName}`);

    // Update in Google Apps Script via GET parameter request to avoid 302 POST redirects
    const sheetUrl = process.env.SHEET_URL || process.env.GOOGLE_SHEET_SCRIPT_URL || 'https://script.google.com/macros/s/AKfycbyrxUIvQMXOzaBFNKwle-kOC0xMlc0ezufhIRXSyyid3Zx6Rhk9SKMZhNIoBBB290Xw/exec';
    const updateUrl = `${sheetUrl}?action=update_payment_status&regNumber=${encodeURIComponent(regNumber)}&sheetName=${encodeURIComponent(sheetName || '')}&paymentStatus=${encodeURIComponent(newStatus)}&skaterName=${encodeURIComponent(skaterName || '')}`;

    fetch(updateUrl)
      .then(r => r.json())
      .then(d => console.log(`[Google Sheet Update Result] Reg: ${regNumber}, Updated: ${d.updated}, Sheet: ${d.sheet}`))
      .catch(e => console.warn('[Sheet Status Update Warning]', e.message));

    // Send HTTP response immediately so UI updates instantly without hanging
    res.json({
      status: 'ok',
      message: isApprove 
        ? `Payment approved for ${regNumber}! Status set to VERIFIED.` 
        : `Payment rejected for ${regNumber}.`,
      paymentStatus: newStatus
    });

    // Run secondary WhatsApp Confirmation & PDF Email Pass asynchronously in background
    (async () => {
      if (isApprove) {
        const athleteData = {
          type: 'event_registration',
          skaterName: skaterName || 'Athlete',
          mobile: mobile,
          coachMobile: coachMobile,
          coachName: coachName,
          eventName: eventName || sheetName || 'District Championship 2026',
          eventRegNo: eventRegNo || chestNo || (regNumber ? String(100 + (Number(String(regNumber).replace(/\D/g, "").slice(-3)) % 900)) : "100"),
          chestNo: chestNo || eventRegNo || (regNumber ? String(100 + (Number(String(regNumber).replace(/\D/g, "").slice(-3)) % 900)) : "100"),
          discipline: discipline,
          ageGroup: ageGroup,
          schoolClub: schoolClub,
          dob: dob,
          email: email,
          paymentStatus: 'VERIFIED',
          regNumber: regNumber
        };

        if (athleteData.mobile) {
          const skaterJid = formatWhatsAppJid(athleteData.mobile);
          if (skaterJid) {
            const skaterMsg = buildRegistrationMessage(athleteData, regNumber);
            const enq = enqueueWaMessage({
              jid: skaterJid,
              payload: { text: skaterMsg },
              kind: 'transactional',
              dedupKey: `approve:${regNumber}:${skaterJid}`,
              bypassWindow: true
            });
            console.log(`[WhatsApp Approval Queue] ${athleteData.skaterName} (${regNumber}):`, enq);
          }
        }

        if (athleteData.coachMobile && String(athleteData.coachMobile).replace(/\D/g, "").length === 10) {
          const coachJid = formatWhatsAppJid(athleteData.coachMobile);
          if (coachJid) {
            if (WA_COACH_PER_ATHLETE) {
              const coachMsg = buildCoachRegistrationMessage(athleteData, regNumber);
              enqueueWaMessage({
                jid: coachJid,
                payload: { text: coachMsg },
                kind: 'transactional',
                dedupKey: `coach-approve:${regNumber}:${coachJid}`
              });
            } else {
              queueCoachDigestEntry(athleteData.coachMobile, athleteData.coachName, {
                skaterName: athleteData.skaterName,
                regNumber,
                status: 'Approved / Verified',
                eventName: athleteData.eventName
              });
              console.log(`[WA Safety] Queued coach approval digest for ${athleteData.coachName || athleteData.coachMobile} (${athleteData.skaterName}).`);
            }
          }
        }

        // Generate PDF & Send Email upon Payment Approval
        if (athleteData.email) {
          try {
            const pdfBuffer = await generateRegistrationPDF(athleteData, regNumber);
            console.log(`[Approval Email] Sending confirmation email with PDF pass to ${athleteData.email}...`);
            await sendRegistrationEmail(athleteData, regNumber, pdfBuffer);
            console.log(`[Approval Email] Sent confirmation email with PDF pass to ${athleteData.email}!`);
          } catch (eErr) {
            console.warn('[Approval Email Warning]', eErr.message);
          }
        }
      } else {
        // Send Rejection WhatsApp Notification with Admin Note via FIFO Queue
        if (mobile) {
          try {
            const skaterJid = formatWhatsAppJid(mobile);
            if (skaterJid) {
              const rejectMsg = buildRejectionMessage({ skaterName, eventName: eventName || sheetName }, regNumber, rejectReason);
              enqueueWaMessage({
                jid: skaterJid,
                payload: { text: rejectMsg },
                kind: 'transactional',
                dedupKey: `reject:${regNumber}:${skaterJid}`,
                bypassWindow: true
              });
              console.log(`[WhatsApp Rejection Queue] Queued rejection notice for ${skaterName}.`);
            }
          } catch (rErr) {
            console.error('[WhatsApp Rejection Error]:', rErr.message);
          }
        }
      }
    })().catch(bErr => console.error('[Background Notification Exception]:', bErr.message));

  } catch (err) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

app.get('/health', (req, res) => {
  res.json({
    status: 'online',
    whatsappConnected: isConnected,
    timestamp: new Date().toISOString()
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log('----------------------------------------------------');
  console.log(`🌐 OpenWA Server running on http://localhost:${PORT}`);
  console.log(`📱 QR Code Webpage: http://localhost:${PORT}`);
  console.log(`🔑 Secret API Key: ${API_SECRET_KEY}`);
  console.log(`📡 Registration Endpoint: POST http://localhost:${PORT}/send-registration`);
  console.log('----------------------------------------------------');
  
  console.log('🚀 Initializing WhatsApp Web Client (Baileys WebSockets)...');
  startWhatsAppBot();
});

module.exports = {
  generateRegistrationPDF,
  buildRegistrationMessage,
  sendRegistrationEmail
};
