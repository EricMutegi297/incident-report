const mongoose = require('mongoose');
const Case = require('./models/Case');
require('dotenv').config();

mongoose
  .connect(process.env.MONGODB_URI)
  .then(async () => {
    console.log('Connected to MongoDB');
    const cases = await Case.find();
    for (let caseItem of cases) {
      if (!caseItem.createdAt || caseItem.createdAt < new Date('2020-01-01')) {
        // If createdAt is missing or seems incorrect, set it to taskingDate
        caseItem.createdAt = caseItem.taskingDate;
        await caseItem.save();
        console.log(`Updated createdAt for Case ID: ${caseItem.caseId} to ${caseItem.createdAt}`);
      }
    }
    console.log('Finished updating createdAt fields');
    mongoose.connection.close();
  })
  .catch((err) => {
    console.error('Error:', err);
    mongoose.connection.close();
  });