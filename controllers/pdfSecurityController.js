const fs = require('fs');
const fsp = require('fs').promises;
const path = require('path');
const { PDFDocument } = require('@cantoo/pdf-lib');

const processedDir = path.join(__dirname, '..', 'processed');
if (!fs.existsSync(processedDir)) {
  fs.mkdirSync(processedDir, { recursive: true });
}

function safeUnlink(filePath) {
  if (!filePath) return;
  fs.unlink(filePath, () => {});
}

exports.lockPdf = async (req, res) => {
  const inputPath = req.file?.path;
  let outputPath = null;

  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Please upload a PDF file.' });
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const ownerPassword =
      typeof req.body?.ownerPassword === 'string' && req.body.ownerPassword.trim()
        ? req.body.ownerPassword
        : password;

    if (!password) {
      return res.status(400).json({ error: 'Password is required to lock the PDF.' });
    }

    const pdfBytes = await fsp.readFile(inputPath);
    const pdfDoc = await PDFDocument.load(pdfBytes);

    await pdfDoc.encrypt({
      userPassword: password,
      ownerPassword,
    });

    const encryptedBytes = await pdfDoc.save();
    const baseName = path.basename(req.file.originalname || 'document.pdf', '.pdf').replace(/[^a-zA-Z0-9._-]/g, '_');
    const outputName = `locked-${Date.now()}-${baseName}.pdf`;
    outputPath = path.join(processedDir, outputName);

    await fsp.writeFile(outputPath, encryptedBytes);
    safeUnlink(inputPath);

    return res.download(outputPath, `${baseName}-locked.pdf`, () => {
      setTimeout(() => safeUnlink(outputPath), 60 * 1000).unref();
    });
  } catch (error) {
    safeUnlink(inputPath);
    safeUnlink(outputPath);
    const msg = error?.message || 'Failed to lock PDF.';
    const status = /encrypted|password/i.test(msg) ? 400 : 500;
    return res.status(status).json({ error: msg });
  }
};

exports.unlockPdf = async (req, res) => {
  const inputPath = req.file?.path;
  let outputPath = null;

  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Please upload a PDF file.' });
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const pdfBytes = await fsp.readFile(inputPath);

    let pdfDoc;
    try {
      pdfDoc = await PDFDocument.load(pdfBytes, { password });
    } catch (err) {
      safeUnlink(inputPath);
      return res.status(400).json({
        error: /password/i.test(err?.message)
          ? 'Incorrect password. Please check and try again.'
          : err?.message || 'Failed to unlock PDF.',
      });
    }

    const unlockedBytes = await pdfDoc.save();
    const baseName = path.basename(req.file.originalname || 'document.pdf', '.pdf').replace(/[^a-zA-Z0-9._-]/g, '_');
    const outputName = `unlocked-${Date.now()}-${baseName}.pdf`;
    outputPath = path.join(processedDir, outputName);

    await fsp.writeFile(outputPath, unlockedBytes);
    safeUnlink(inputPath);

    return res.download(outputPath, `${baseName}-unlocked.pdf`, () => {
      setTimeout(() => safeUnlink(outputPath), 60 * 1000).unref();
    });
  } catch (error) {
    safeUnlink(inputPath);
    safeUnlink(outputPath);
    return res.status(500).json({ error: error?.message || 'Failed to unlock PDF.' });
  }
};
