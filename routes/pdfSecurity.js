const express = require('express');
const multer = require('multer');
const { lockPdf, unlockPdf } = require('../controllers/pdfSecurityController');

const router = express.Router();
const upload = multer({
  dest: 'uploads/',
  limits: { fileSize: 100 * 1024 * 1024 },
});

router.post('/lock', upload.single('pdf'), lockPdf);
router.post('/unlock', upload.single('pdf'), unlockPdf);

module.exports = router;
