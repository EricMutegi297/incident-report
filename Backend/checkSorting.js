const mongoose = require('mongoose');
const Case = require('./models/Case');
require('dotenv').config();

mongoose
  .connect(process.env.MONGODB_URI)
  .then(async () => {
    console.log('Connected to MongoDB');
    const cases = await Case.find().sort({ createdAt: -1 }); // Sort by createdAt, descending
    console.log('Cases sorted by createdAt (descending):');
    cases.forEach((caseItem, index) => {
      console.log(
        `${index + 1}. Case ID: ${caseItem.caseId}, createdAt: ${caseItem.createdAt}, Tasking Date: ${caseItem.taskingDate}`
      );
    });
    mongoose.connection.close();
  })
  .catch((err) => {
    console.error('Error:', err);
    mongoose.connection.close();
  });