const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const adminSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
    },
    phone: {
      type: String,
      trim: true,
    },
    role: {
      type: String,
      enum: ["SUPER_ADMIN", "ADMIN"],
      default: "ADMIN",
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

const isBcryptHash = (value) => typeof value === "string" && value.startsWith("$2");

// Ensure passwordHash is hashed on create/save operations.
adminSchema.pre("save", async function hashPasswordOnSave(next) {
  if (!this.isModified("passwordHash") || !this.passwordHash) return next();
  if (isBcryptHash(this.passwordHash)) return next();

  this.passwordHash = await bcrypt.hash(this.passwordHash, 10);
  next();
});

// Ensure passwordHash is hashed on update operations.
adminSchema.pre("findOneAndUpdate", async function hashPasswordOnUpdate(next) {
  const update = this.getUpdate() || {};
  const password = update.passwordHash || (update.$set && update.$set.passwordHash);

  if (!password || isBcryptHash(password)) return next();

  const hashed = await bcrypt.hash(password, 10);
  if (update.$set && update.$set.passwordHash) {
    update.$set.passwordHash = hashed;
  } else {
    update.passwordHash = hashed;
  }

  this.setUpdate(update);
  next();
});

module.exports = mongoose.model("Admin", adminSchema);