const mongoose = require('mongoose');
const Case = require('./models/Case');
require('dotenv').config();

mongoose
  .connect(process.env.MONGODB_URI)
  .then(async () => {
    console.log('Connected to MongoDB');
    const cases = await Case.find().sort({ createdAt: 1 }); // Sort by creation date, oldest first

    for (let i = 0; i < cases.length; i++) {
      const caseItem = cases[i];

      // Set default values for required fields if they are missing
      if (!caseItem.taskingDate) {
        caseItem.taskingDate = new Date(); // Use current date as default
      }
      if (!caseItem.serviceNumber) {
        caseItem.serviceNumber = 'Unknown'; // Default value
      }
      if (caseItem.isCivilian === undefined) {
        caseItem.isCivilian = false; // Default to false
      }
      if (!caseItem.rank && !caseItem.isCivilian) {
        caseItem.rank = 'Unknown'; // Default value if not civilian
      }
      if (!caseItem.name) {
        caseItem.name = 'Unknown'; // Default value
      }
      if (!caseItem.unit) {
        caseItem.unit = 'Unknown'; // Default value
      }
      if (!caseItem.offence) {
        caseItem.offence = 'Unknown'; // Default value
      }
      if (!caseItem.description) {
        caseItem.description = 'No description provided'; // Default value
      }

      // Fix status field to match enum values
      if (caseItem.status) {
        const normalizedStatus = caseItem.status.toLowerCase();
        if (normalizedStatus === 'pending') {
          caseItem.status = 'Pending';
        } else if (normalizedStatus === 'under investigation') {
          caseItem.status = 'Under Investigation';
        } else if (normalizedStatus === 'case closed') {
          caseItem.status = 'Case Closed';
        } else {
          caseItem.status = 'Pending'; // Default to Pending if invalid
        }
      } else {
        caseItem.status = 'Pending'; // Default if status is missing
      }

      // Assign serial number
      caseItem.serialNumber = i + 1;

      // Save the updated case
      await caseItem.save();
      console.log(`Updated case ${caseItem.caseId || caseItem._id} with serialNumber ${i + 1}`);
    }

    console.log('Finished updating serial numbers');
    mongoose.connection.close();
  })
  .catch((err) => {
    console.error('Error:', err);
    mongoose.connection.close();
  });