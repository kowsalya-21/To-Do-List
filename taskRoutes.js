const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const { getTasks, addTask, updateTask, deleteTask } = require('../controllers/taskController');

// Secure all task routes
router.use(auth);

router.route('/')
  .get(getTasks)
  .post(addTask);

router.route('/:id')
  .put(updateTask)
  .delete(deleteTask);

module.exports = router;
