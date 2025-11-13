#!/usr/bin/env ts-node

import { config } from 'dotenv';

config();

async function testAIConnection() {
  console.log('Testing AI Connection (poe-api)...\n');

  const poeCookie = process.env.POE_COOKIE;

  if (!poeCookie) {
    console.error('❌ POE_COOKIE not found in .env');
    console.error('Please set POE_COOKIE in your .env file');
    console.error('See AI_INTEGRATION.md for instructions\n');
    process.exit(1);
  }

  console.log('✅ POE_COOKIE found');
  console.log(`   Length: ${poeCookie.length} characters`);

  try {
    // Try to import poe-api
    console.log('\nImporting poe-api...');
    const Poe = await import('poe-api');

    console.log('✅ poe-api imported successfully');

    // Create client
    console.log('\nInitializing poe-api client...');
    const client = new Poe.Client({
      cookie: poeCookie,
    });

    console.log('✅ Client initialized');

    // Test GPT-4
    console.log('\nTesting GPT-4...');
    let response = '';
    for await (const chunk of client.sendMessage({
      bot: 'GPT-4-Turbo',
      message: 'Respond with "OK" if you receive this message.',
    })) {
      response += chunk.text || '';
    }

    console.log(`GPT-4 Response: ${response.trim()}`);
    console.log('✅ GPT-4 working!\n');

    // Test Claude
    console.log('Testing Claude...');
    response = '';
    for await (const chunk of client.sendMessage({
      bot: 'Claude-3-Opus',
      message: 'Respond with "OK" if you receive this message.',
    })) {
      response += chunk.text || '';
    }

    console.log(`Claude Response: ${response.trim()}`);
    console.log('✅ Claude working!\n');

    console.log('================================');
    console.log('✅ All AI services operational!');
    console.log('================================\n');

    process.exit(0);
  } catch (error) {
    console.error('\n❌ AI connection test failed:', error.message);

    if (error.message.includes('Cannot find module')) {
      console.error('\nInstall poe-api: npm install poe-api\n');
    } else if (error.message.includes('Invalid cookie')) {
      console.error('\nYour POE_COOKIE appears to be invalid or expired');
      console.error('Please extract a fresh cookie from poe.com');
      console.error('See AI_INTEGRATION.md for instructions\n');
    } else {
      console.error('\nUnexpected error. Check your network connection and POE_COOKIE\n');
    }

    process.exit(1);
  }
}

testAIConnection();
