const express = require('express');
const router = express.Router();
const { registerUser, loginUser, verifyEmailExists, forgotPassword } = require('../controllers/authController');

router.post('/register', registerUser);
router.post('/login', loginUser);
router.post('/verify-email', verifyEmailExists);
router.post('/forgot-password', forgotPassword);

module.exports = router;
