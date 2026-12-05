const bcrypt = require('bcryptjs');
const { sequelize, User, Task } = require('../server');

async function seed() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Sample data seeding is disabled in production.');
  }

  await sequelize.authenticate();
  await sequelize.sync();

  const email = process.env.SEED_EMAIL || 'demo@example.com';
  const password = process.env.SEED_PASSWORD || 'DemoPass123!';
  const [user] = await User.findOrCreate({
    where: { email },
    defaults: {
      username: 'demo',
      email,
      passwordHash: await bcrypt.hash(password, 12)
    }
  });

  const sampleTasks = [
    { title: 'Review the task API', description: 'Try the authenticated task endpoints.' },
    { title: 'Deploy the application', description: 'Configure the production service.' }
  ];

  for (const task of sampleTasks) {
    await Task.findOrCreate({
      where: { userId: user.id, title: task.title },
      defaults: { ...task, userId: user.id }
    });
  }

  console.log(`Seed complete. Development login: ${email} / ${password}`);
}

seed()
  .catch((error) => {
    console.error('Database seeding failed:', error);
    process.exitCode = 1;
  })
  .finally(() => sequelize.close());
