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
