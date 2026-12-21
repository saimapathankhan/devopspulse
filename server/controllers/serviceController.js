// Services controller: CRUD and health check.
const mongoose = require('mongoose');
const Service = require('../models/Service');
const Incident = require('../models/Incident');
const { syncIncident } = require('../utils/incidentSync');

const CHECK_TIMEOUT_MS = 5000;

// Returns the service or sends 400/404 and returns null.
async function findOr404(id, res) {
  if (!mongoose.isValidObjectId(id)) {
    res.status(400).json({ message: 'Invalid service id' });
    return null;
  }
  const service = await Service.findById(id);
  if (!service) {
    res.status(404).json({ message: 'Service not found' });
    return null;
  }
  return service;
}

exports.list = async (_req, res, next) => {
  try {
    const services = await Service.find().sort({ createdAt: -1 });
    res.json({ services });
  } catch (err) {
    next(err);
  }
};

exports.get = async (req, res, next) => {
  try {
    const service = await findOr404(req.params.id, res);
    if (service) res.json({ service });
  } catch (err) {
    next(err);
  }
};

exports.create = async (req, res, next) => {
  try {
    const { name, url, environment } = req.body;

    if (await Service.findOne({ name })) {
      return res.status(409).json({ message: 'Service name already in use' });
    }

    const owner = req.user._id || req.user.id || req.user.userId;
    const service = await Service.create({ name, url, environment, owner });
    res.status(201).json({ service });
  } catch (err) {
    next(err);
  }
};

exports.update = async (req, res, next) => {
  try {
    const service = await findOr404(req.params.id, res);
    if (!service) return;

    const { name, url, environment } = req.body;

    if (name !== service.name && (await Service.findOne({ name }))) {
      return res.status(409).json({ message: 'Service name already in use' });
    }

    service.name = name;
    service.url = url;
    if (environment) service.environment = environment;
    await service.save();

    res.json({ service });
  } catch (err) {
    next(err);
  }
};

exports.remove = async (req, res, next) => {
  try {
    const service = await findOr404(req.params.id, res);
    if (!service) return;
    await Incident.deleteMany({ service: service._id });
    await service.deleteOne();
    res.json({ message: 'Service deleted' });
  } catch (err) {
    next(err);
  }
};

// Pings the service URL, stores up/down + response time, and syncs incidents.
exports.check = async (req, res, next) => {
  try {
    const service = await findOr404(req.params.id, res);
    if (!service) return;

    const started = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CHECK_TIMEOUT_MS);
    let status = 'down';

    try {
      const response = await fetch(service.url, { signal: controller.signal });
      status = response.ok ? 'up' : 'down';
    } catch (_e) {
      status = 'down';
    } finally {
      clearTimeout(timer);
    }

    service.status = status;
    service.responseTimeMs = Date.now() - started;
    service.lastCheckedAt = new Date();
    await service.save();

    // An incident problem must never break the health check itself.
    try {
      await syncIncident(service, status);
    } catch (e) {
      console.error('Incident sync failed:', e.message);
    }

    res.json({ service });
  } catch (err) {
    next(err);
  }
};