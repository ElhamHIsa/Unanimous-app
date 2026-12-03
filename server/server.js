require('dotenv').config({ quiet: true });
const express = require('express');
const { errorHandler } = require('./middleware/errors');

const app = express();
const port = process.env.PORT || 3000;

app.use(express.json());
app.use('/api', require('./routes'));
app.use(errorHandler);

app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});
