import mongoose from "mongoose";

const ResponseSchema = new mongoose.Schema({
  formId: { type: mongoose.Schema.Types.ObjectId, ref: "Form", required: true },
  responses: [
    {
      questionId: { type: mongoose.Schema.Types.ObjectId, required: true },
      answer: mongoose.Schema.Types.Mixed,
      score: { type: Number, default: null }  // <-- add this field
    }
  ],
}, { timestamps: true });

export default mongoose.model("Response", ResponseSchema);
