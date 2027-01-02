import Joi from "joi";
import { categories } from "./categories.js";

// eslint-disable-next-line no-control-regex -- Reject control characters in submitted text.
const singleLine = /^[^<>\u0000-\u001f\u007f-\u009f]+$/u;

// eslint-disable-next-line no-control-regex -- Reject control characters except permitted whitespace.
const multiLine = /^[^<>\u0000-\u0008\u000b-\u001f\u007f-\u009f]*$/u;

function plainText(min, max) {
  return Joi.string()
    .trim()
    .min(min)
    .max(max)
    .pattern(singleLine, "plain text")
    .messages({
      "string.pattern.name":
        "{{#label}} must contain plain text without HTML tags or control characters",
    });
}

const emailSpec = Joi.string().trim().max(254).email().required();

const passwordSpec = Joi.string().max(1024, "utf8").required();

export const PlaceSpec = Joi.object({
  name: plainText(3, 100).required(),

  category: Joi.string()
    .trim()
    .valid(...categories)
    .required(),

  location: plainText(3, 100).required(),

  description: Joi.string()
    .replace(/\r\n?/g, "\n")
    .trim()
    .max(2000)
    .pattern(multiLine, "plain text")
    .messages({
      "string.pattern.name":
        "{{#label}} must contain plain text without HTML tags or control characters",
    })
    .allow("")
    .optional(),

  latitude: Joi.number().empty("").min(-90).max(90).optional(),

  longitude: Joi.number().empty("").min(-180).max(180).optional(),

  isPublic: Joi.boolean().optional(),
})
  .unknown(false)
  .required();

export const UserCredentialsSpec = Joi.object({
  email: emailSpec,
  password: passwordSpec,
})
  .unknown(false)
  .required()
  .label("UserCredentials");

export const UserSpec = UserCredentialsSpec.keys({
  firstName: plainText(2, 50).required(),
  lastName: plainText(2, 50).required(),

  password: Joi.string().min(8).max(72, "utf8").required(),
}).label("UserDetails");

export const ProfileSpec = Joi.object({
  firstName: plainText(2, 50).required(),
  lastName: plainText(2, 50).required(),
})
  .unknown(false)
  .required();

export const ChangePasswordSpec = Joi.object({
  currentPassword: passwordSpec,

  newPassword: Joi.string()
    .min(8)
    .max(72, "utf8")
    .invalid(Joi.ref("currentPassword"))
    .required()
    .messages({
      "any.invalid": "New password must be different from the current password",
    }),

  confirmPassword: Joi.string()
    .valid(Joi.ref("newPassword"))
    .required()
    .messages({
      "any.only": "New passwords must match",
    }),
})
  .unknown(false)
  .required();

export const ReviewSpec = Joi.object({
  rating: Joi.number().integer().min(1).max(5).required(),

  comment: Joi.string()
    .replace(/\r\n?/g, "\n")
    .trim()
    .min(3)
    .max(1000)
    .pattern(multiLine, "plain text")
    .messages({
      "string.pattern.name":
        "{{#label}} must contain plain text without HTML tags or control characters",
    })
    .required(),
})
  .unknown(false)
  .required();

export const NoticeSpec = Joi.object({
  title: plainText(3, 100).required(),

  message: Joi.string()
    .replace(/\r\n?/g, "\n")
    .trim()
    .min(3)
    .max(1000)
    .pattern(multiLine, "plain text")
    .messages({
      "string.pattern.name":
        "{{#label}} must contain plain text without HTML tags or control characters",
    })
    .required(),
})
  .unknown(false)
  .required();
