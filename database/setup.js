const { sequelize } = require('../server');

async function setup() {
  try {
    await sequelize.authenticate();
    await sequelize.sync();
    console.log('Database setup complete.');
  } catch (error) {
    console.error('Database setup failed:', error);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

setup();
