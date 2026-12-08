require('dotenv').config();
const bcrypt = require('bcrypt');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const Hub = require('./models/Hub');
const Customer = require('./models/Customer');

const INITIAL_HUBS = [
  {
    name: 'Ahmedabad Central Hub',
    city: 'Ahmedabad',
    pincode: '380001',
    isOperational: true
  },
  {
    name: 'Mumbai West Hub',
    city: 'Mumbai',
    pincode: '400001',
    isOperational: true
  },
  {
    name: 'Delhi North Hub',
    city: 'New Delhi',
    pincode: '110001',
    isOperational: true
  },
  {
    name: 'Surat Maintenance Hub',
    city: 'Surat',
    pincode: '395001',
    isOperational: false
  }
];

const parseCliArgs = (argv) => {
  const parsed = {};
  for (const arg of argv) {
    if (arg.startsWith('--') && arg.includes('=')) {
      const [key, ...rest] = arg.slice(2).split('=');
      parsed[key] = rest.join('=');
    }
  }
  return parsed;
};

const seedDatabase = async () => {
  await connectDB();

  try {
    for (const hubData of INITIAL_HUBS) {
      await Hub.findOneAndUpdate(
        { name: hubData.name },
        { $set: hubData },
        { upsert: true, new: true, runValidators: true }
      );
    }
    console.log(`[SEED] Upserted ${INITIAL_HUBS.length} hubs (including 1 non-operational hub).`);

    // Safe agent provisioning via environment variables or CLI flags (never hardcoded)
    const cli = parseCliArgs(process.argv.slice(2));
    const agentEmail = process.env.SEED_AGENT_EMAIL || cli['agent-email'];
    const agentPassword = process.env.SEED_AGENT_PASSWORD || cli['agent-password'];
    const agentName = process.env.SEED_AGENT_NAME || cli['agent-name'] || 'SwiftParcel Operations Agent';
    const agentPhone = process.env.SEED_AGENT_PHONE || cli['agent-phone'] || '9876543210';

    if (agentEmail && agentPassword) {
      if (agentPassword.length < 6) {
        throw new Error('Agent password must be at least 6 characters.');
      }

      const hashedPassword = await bcrypt.hash(agentPassword, 10);
      const existingAgent = await Customer.findOne({ email: agentEmail.toLowerCase() });

      if (existingAgent) {
        existingAgent.name = agentName;
        existingAgent.phone = agentPhone;
        existingAgent.password = hashedPassword;
        existingAgent.role = 'agent';
        await existingAgent.save();
        console.log(`[SEED] Updated existing agent account (${existingAgent.email}).`);
      } else {
        await Customer.create({
          name: agentName,
          email: agentEmail.toLowerCase(),
          password: hashedPassword,
          phone: agentPhone,
          role: 'agent'
        });
        console.log(`[SEED] Created agent account (${agentEmail.toLowerCase()}).`);
      }
    } else {
      console.log(
        '[SEED] No agent credentials supplied. To provision an agent safely, set SEED_AGENT_EMAIL and SEED_AGENT_PASSWORD in backend/.env (or pass --agent-email=... --agent-password=...) and re-run.'
      );
    }
  } finally {
    await mongoose.connection.close();
    console.log('[SEED] Database connection closed.');
  }
};

seedDatabase().catch((error) => {
  console.error('[SEED] Failed:', error.message);
  process.exit(1);
});

