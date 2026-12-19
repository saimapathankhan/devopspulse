// DevOpsPulse server entry point.
// Placeholder: Express app skeleton will be added in later phases.

const express = require('express');
const app = express();

app.use(express.json());

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});

module.exports = app;
