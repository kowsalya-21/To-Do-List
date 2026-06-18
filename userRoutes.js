const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');
const auth = require('../middleware/auth');
const User = require('../models/User');

// Ensure upload directory exists
const uploadDir = path.join(__dirname, '../uploads/profile');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Multer generic local disk storage configuration
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname);
    cb(null, req.user.id + '-' + Date.now() + ext);
  }
});

const upload = multer({ storage: storage });

/**
 * @route   POST /api/users/upload-profile
 * @desc    Upload an image natively resolving into standard uploads.
 * @access  Private
 */
router.post('/upload-profile', auth, upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ msg: 'No image file uploaded.' });
    }
    
    // Format exactly as the user specified: "/uploads/profile/filename.jpg"
    const profileImageUrl = `/uploads/profile/${req.file.filename}`;
    
    // Safely update specific string
    await User.findByIdAndUpdate(req.user.id, { profileImage: profileImageUrl });
    
    res.json({ profileImage: profileImageUrl });
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Server error during multipart image upload.' });
  }
});

/**
 * @route   PUT /api/users/update-profile
 * @desc    Update native dashboard profile properties.
 * @access  Private
 */
router.put('/update-profile', auth, async (req, res) => {
  try {
    console.log("BODY:", req.body);
    console.log("USER:", req.user);

    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Update basic fields
    if (req.body.name) user.name = req.body.name;
    if (req.body.email) user.email = req.body.email;

    // Handle password ONLY IF provided
    if (req.body.password && req.body.password.trim() !== "") {
      if (!req.body.currentPassword) {
        return res.status(400).json({
          message: "Current password required"
        });
      }

      const isMatch = await bcrypt.compare(
        req.body.currentPassword,
        user.password
      );

      if (!isMatch) {
        return res.status(400).json({
          message: "Wrong current password"
        });
      }

      const salt = await bcrypt.genSalt(10);
      user.password = await bcrypt.hash(req.body.password, salt);
    }

    await user.save();

    res.json({
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        profileImage: user.profileImage
      }
    });

  } catch (error) {
    console.error("ERROR:", error);
    res.status(500).json({
      message: "Server error"
    });
  }
});

/**
 * @route   GET /api/users/profile
 * @desc    Get user decoupled natively resolving specifically isolated profile properties.
 * @access  Private
 */
router.get('/profile', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password');
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    res.json(user);
  } catch (error) {
    console.error("ERROR:", error);
    res.status(500).json({ message: "Server error" });
  }
});

global.otpStore = global.otpStore || {};

router.post('/verify-email', async (req, res) => {
  try {
    const rawEmail = req.body.email;
    const email = rawEmail ? rawEmail.trim().toLowerCase() : '';
    
    console.log("Forgot password API hit");
    
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const otp = Math.floor(1000 + Math.random() * 9000);
    global.otpStore[email] = otp;

    console.log("===== OTP GENERATED =====");
    console.log("Email:", email);
    console.log("OTP:", otp);
    console.log("=========================");

    res.json({ message: 'OTP sent successfully' });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
});

router.post('/verify-otp', async (req, res) => {
  try {
    const { email: rawEmail, otp } = req.body;
    const email = rawEmail ? rawEmail.trim().toLowerCase() : '';
    
    if (global.otpStore[email] && global.otpStore[email].toString() === otp.toString()) {
      delete global.otpStore[email];
      return res.json({ success: true });
    } else {
      return res.status(400).json({ message: "Invalid OTP" });
    }
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
});

router.post('/forgot-password', async (req, res) => {
  try {
    const { email: rawEmail, newPassword } = req.body;
    const email = rawEmail ? rawEmail.trim().toLowerCase() : '';
    
    let user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(newPassword, salt);
    await user.save();

    res.json({ message: 'Password updated successfully' });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
});

module.exports = router;
