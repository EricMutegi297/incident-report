// routes/teams.js
const express = require('express');
const router = express.Router();
const Team = require('../models/Team');
const Investigator = require('../models/Investigator');
const authMiddleware = require('../middleware/auth');

const formatDate = (date) => {
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = String(date.getFullYear()).slice(-2);
    return `${day}${month}${year}`;
};

const generateTeamId = async (creationDate) => {
    const dateStr = formatDate(creationDate);
    const regex = new RegExp(`^\\d{2}/${dateStr}$`);
    const count = await Team.countDocuments({ teamId: { $regex: regex } });
    const sequence = String(count + 1).padStart(2, '0');
    return `${sequence}/${dateStr}`;
};

router.get('/', authMiddleware, async (req, res) => {
    try {
        const teams = await Team.find()
            .populate('teamIC', 'name serviceNumber email rank trade')
            .populate('members', 'name serviceNumber email rank trade')
            .sort({ createdAt: 1 });
        res.status(200).json(teams);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch teams', message: error.message });
    }
});

router.post('/', authMiddleware, async (req, res) => {
    try {
        const { teamName, teamIC, members } = req.body;

        if (!teamIC || !members) {
            return res.status(400).json({ error: 'Team IC and members are required' });
        }

        const teamICServiceNumber = typeof teamIC === 'object' ? teamIC.serviceNumber : teamIC;
        const memberServiceNumbers = Array.isArray(members) 
            ? members.map(member => typeof member === 'object' ? member.serviceNumber : member)
            : [];

        if (!teamICServiceNumber || memberServiceNumbers.length < 2 || memberServiceNumbers.length > 5) {
            return res.status(400).json({ error: 'Team must have 2 to 5 members and valid IC' });
        }

        const teamICDoc = await Investigator.findOne({ serviceNumber: teamICServiceNumber });
        if (!teamICDoc) return res.status(400).json({ error: 'Invalid Team IC' });

        const memberDocs = await Investigator.find({ serviceNumber: { $in: memberServiceNumbers } });
        if (memberDocs.length !== memberServiceNumbers.length) {
            return res.status(400).json({ error: 'One or more members not found' });
        }

        if (memberServiceNumbers.includes(teamICServiceNumber)) {
            return res.status(400).json({ error: 'Team IC cannot be included in members' });
        }

        const finalTeamName = teamName ? teamName.trim() : `Team_${teamICDoc.name}_${formatDate(new Date())}`;
        if (typeof finalTeamName !== 'string' || finalTeamName.length < 3 || finalTeamName.length > 50) {
            return res.status(400).json({ error: 'Invalid team name' });
        }

        const existingTeam = await Team.findOne({ teamName: finalTeamName });
        if (existingTeam) return res.status(400).json({ error: 'Team name already exists' });

        const teamId = await generateTeamId(new Date());

        const newTeam = new Team({
            teamId,
            teamName: finalTeamName,
            teamIC: teamICDoc._id,
            members: memberDocs.map(m => m._id),
        });

        await newTeam.save();

        const populatedTeam = await Team.findById(newTeam._id)
            .populate('teamIC', 'name serviceNumber email rank trade')
            .populate('members', 'name serviceNumber email rank trade');

        res.status(201).json({ message: 'Team created successfully', team: populatedTeam });
    } catch (error) {
        if (error.name === 'ValidationError') {
            return res.status(400).json({ error: 'Validation error', errors: error.errors });
        }
        if (error.code === 11000) {
            return res.status(400).json({ error: 'Duplicate teamId or teamName' });
        }
        res.status(500).json({ error: 'Failed to create team', message: error.message });
    }
});

// DELETE a team by ID
router.delete('/:id', authMiddleware, async (req, res) => {
    try {
        const team = await Team.findByIdAndDelete(req.params.id);
        if (!team) return res.status(404).json({ error: 'Team not found' });
        res.status(200).json({ message: 'Team deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: 'Failed to delete team', message: error.message });
    }
});

// PUT update a team by ID
router.put('/:id', authMiddleware, async (req, res) => {
    try {
        const { teamName, teamIC, members } = req.body;

        if (!teamName || !teamIC || !Array.isArray(members)) {
            return res.status(400).json({ error: 'Invalid request payload' });
        }

        const teamICDoc = await Investigator.findById(teamIC);
        const memberDocs = await Investigator.find({ _id: { $in: members } });

        if (!teamICDoc || memberDocs.length !== members.length) {
            return res.status(400).json({ error: 'Invalid IC or members' });
        }

        const updatedTeam = await Team.findByIdAndUpdate(
            req.params.id,
            { teamName, teamIC, members },
            { new: true, runValidators: true }
        ).populate('teamIC', 'name serviceNumber email rank trade')
         .populate('members', 'name serviceNumber email rank trade');

        if (!updatedTeam) return res.status(404).json({ error: 'Team not found' });

        res.status(200).json({ message: 'Team updated successfully', team: updatedTeam });
    } catch (error) {
        res.status(500).json({ error: 'Failed to update team', message: error.message });
    }
});

module.exports = router;