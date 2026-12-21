// Incidents controller: list, get, create, update, resolve, delete.
const mongoose = require('mongoose');
const Incident = require('../models/Incident');
const Service = require('../models/Service');
const User = require('../models/User');
const { getSuggestion } = require('../utils/gemini');

const POPULATE = [
  { path: 'service', select: 'name environment status' },
  { path: 'assignedTo', select: 'username email' },
];

const load = (id) => Incident.findById(id).populate(POPULATE);

// Returns the incident or sends 400/404 and returns null.
async function findOr404(id, res) {
  if (!mongoose.isValidObjectId(id)) {
    res.status(400).json({ message: 'Invalid incident id' });
    return null;
  }
  const incident = await Incident.findById(id);
  if (!incident) {
    res.status(404).json({ message: 'Incident not found' });
    return null;
  }
  return incident;
}

exports.list = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.status) {
      if (!['open', 'resolved'].includes(req.query.status)) {
        return res.status(400).json({ message: 'Invalid status filter' });
      }
      filter.status = req.query.status;
    }
    if (req.query.service) {
      if (!mongoose.isValidObjectId(req.query.service)) {
        return res.status(400).json({ message: 'Invalid service id' });
      }
      filter.service = req.query.service;
    }
    const incidents = await Incident.find(filter).sort({ openedAt: -1 }).populate(POPULATE);
    res.json({ incidents });
  } catch (err) {
    next(err);
  }
};

exports.get = async (req, res, next) => {
  try {
    const found = await findOr404(req.params.id, res);
    if (!found) return;
    res.json({ incident: await load(found._id) });
  } catch (err) {
    next(err);
  }
};

exports.create = async (req, res, next) => {
  try {
    const { service, title, severity, assignedTo } = req.body;

    if (!(await Service.exists({ _id: service }))) {
      return res.status(404).json({ message: 'Service not found' });
    }
    if (assignedTo && !(await User.exists({ _id: assignedTo }))) {
      return res.status(400).json({ message: 'Assigned user not found' });
    }

    const incident = await Incident.create({
      service,
      title,
      severity,
      assignedTo: assignedTo || null,
      source: 'manual',
    });
    res.status(201).json({ incident: await load(incident._id) });
  } catch (err) {
    next(err);
  }
};

exports.update = async (req, res, next) => {
  try {
    const incident = await findOr404(req.params.id, res);
    if (!incident) return;

    const { title, severity, assignedTo } = req.body;

    if (assignedTo !== undefined) {
      if (assignedTo !== null && !(await User.exists({ _id: assignedTo }))) {
        return res.status(400).json({ message: 'Assigned user not found' });
      }
      incident.assignedTo = assignedTo;
    }
    if (title !== undefined) incident.title = title;
    if (severity !== undefined) incident.severity = severity;

    await incident.save();
    res.json({ incident: await load(incident._id) });
  } catch (err) {
    next(err);
  }
};

exports.resolve = async (req, res, next) => {
  try {
    const incident = await findOr404(req.params.id, res);
    if (!incident) return;

    if (incident.status === 'resolved') {
      return res.status(409).json({ message: 'Incident already resolved' });
    }
    incident.status = 'resolved';
    incident.resolvedAt = new Date();
    await incident.save();
    res.json({ incident: await load(incident._id) });
  } catch (err) {
    next(err);
  }
};

exports.remove = async (req, res, next) => {
  try {
    const incident = await findOr404(req.params.id, res);
    if (!incident) return;
    await incident.deleteOne();
    res.json({ message: 'Incident deleted' });
  } catch (err) {
    next(err);
  }
};

exports.suggest = async (req, res, next) => {
  try {
    const incident = await findOr404(req.params.id, res);
    if (!incident) return;

    const service = await Service.findById(incident.service);
    if (!service) {
      return res.status(404).json({ message: 'Service for this incident no longer exists' });
    }

    try {
      const suggestion = await getSuggestion({ incident, service });
      res.json({ suggestion });
    } catch (e) {
      res.status(e.status || 502).json({ message: e.message });
    }
  } catch (err) {
    next(err);
  }
};