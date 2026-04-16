const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const dealerSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    dealerCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    email: {
      type: String,
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      trim: true,
    },
    passwordHash: {
      type: String,
    },
    role: {
      type: String,
      enum: ["DEALER"],
      default: "DEALER",
    },
    address: {
      line1: String,
      city: String,
      state: String,
      pincode: String,
      country: { type: String, default: "India" },
    },
    orderHistory: {
      type: [
        {
          order: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Order",
            required: true,
          },
          orderReference: {
            type: String,
            required: true,
            uppercase: true,
            trim: true,
          },
          status: {
            type: String,
            enum: ["PENDING", "APPROVED", "REJECTED", "CANCELLED"],
            default: "PENDING",
          },
          placedAt: {
            type: Date,
            default: Date.now,
          },
          updatedAt: {
            type: Date,
            default: Date.now,
          },
        },
      ],
      default: [],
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
dealerSchema.pre("save", async function hashPasswordOnSave(next) {
  if (!this.isModified("passwordHash") || !this.passwordHash) return next();
  if (isBcryptHash(this.passwordHash)) return next();

  this.passwordHash = await bcrypt.hash(this.passwordHash, 10);
  next();
});

// Ensure passwordHash is hashed on update operations.
dealerSchema.pre("findOneAndUpdate", async function hashPasswordOnUpdate(next) {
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

module.exports = mongoose.model("Dealer", dealerSchema);