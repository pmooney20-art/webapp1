import Mongoose from "mongoose";

import { connectMongo } from "../src/models/mongo/connect.js";
import { User } from "../src/models/mongo/user.js";

import {
  hashPassword,
  isHashablePassword,
} from "../src/services/password-service.js";

async function migratePasswords() {
  const [mode, databaseName] = process.argv.slice(2);

  if (mode && mode !== "--apply") {
    console.error("Use no arguments for a dry run, or --apply DATABASE_NAME");
    process.exitCode = 1;
    return;
  }

  await connectMongo();

  const target = Mongoose.connection.name;

  const legacyUsers = await User.find({
    password: { $exists: true },
  })
    .select("+password +passwordHash")
    .lean();

  const blocked = legacyUsers.filter(
    (user) => user.passwordHash != null || !isHashablePassword(user.password),
  );

  console.log("Database:", target);
  console.log("Accounts with legacy password field:", legacyUsers.length);
  console.log("Accounts that require review:", blocked.length);

  if (mode !== "--apply") {
    console.log("Dry run only. No user records have been changed.");
    return;
  }

  if (databaseName !== target) {
    console.error("Database name does not match; no records changed.");
    process.exitCode = 1;
    return;
  }

  if (blocked.length > 0) {
    console.error("Review the blocked accounts before migration.");
    process.exitCode = 1;
    return;
  }

  let migrated = 0;
  let skipped = 0;

  for (const user of legacyUsers) {
    const passwordHash = await hashPassword(user.password);

    const result = await User.updateOne(
      {
        _id: user._id,
        passwordHash: null,
        password: user.password,
      },
      {
        $set: { passwordHash },
        $unset: { password: 1 },
      },
      {
        runValidators: true,
      },
    );

    if (result.modifiedCount === 1) {
      migrated += 1;
    } else {
      skipped += 1;
    }
  }

  const remaining = await User.countDocuments({
    password: { $exists: true },
  });

  console.log("Migrated:", migrated);
  console.log("Skipped because the record changed:", skipped);
  console.log("Remaining legacy password fields:", remaining);

  if (remaining > 0) {
    process.exitCode = 1;
  }
}

try {
  await migratePasswords();
} catch (error) {
  console.error("Migration stopped:", error.name);
  process.exitCode = 1;
} finally {
  await Mongoose.disconnect();
}
