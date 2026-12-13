import dotenv from "dotenv";
import connectDB from "./index.js";
import User from "../models/user.model.js";

dotenv.config();

const DEMO_USERS = [
  {
    name: "Aspirant",
    email: "aspirant@aspirantpulse.local",
    password: "Aspirant@123",
    role: "USER",
    education: "Graduate",
    state: "Uttar Pradesh",
    interests: ["Civil Services", "Banking"],
    age: 24,
    gender: "male",
  },
  {
    name: "Admin",
    email: "admin@aspirantpulse.local",
    password: "Admin@123",
    role: "ADMIN",
    education: "Graduate",
    state: "Delhi",
    interests: ["Civil Services"],
    age: 30,
    gender: "male",
  },
];

const seedUsers = async () => {
  try {
    await connectDB();

    for (const item of DEMO_USERS) {
      const existing = await User.findOne({ email: item.email });
      if (existing) {
        console.log(`User already present: ${item.email}`);
        continue;
      }
      await User.create(item);
      console.log(`Seeded ${item.role}: ${item.email}`);
    }

    process.exit(0);
  } catch (error) {
    console.error("User seed failed:", error);
    process.exit(1);
  }
};

seedUsers();
