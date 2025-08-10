// models/Form.js
import mongoose from "mongoose";

const SubQuestionSchema = new mongoose.Schema({
  text: { type: String, required: true },
  options: [String],    // MCQ options
  answer: String       // correct answer for sub-question
});

const QuestionSchema = new mongoose.Schema({
  type: { type: String, required: true }, // cloze, categorize, comprehension, mcq

  // Only required for categorize questions
  questionText: {
    type: String,
    required: function () {
      return this.type === "categorize";
    },
  },

  image: { type: String },

  // Categorize question fields
  options: [String],
  categories: [String],
  answer: { type: Object },  // object mapping category -> array of options

  // Cloze question fields
  passage: String,
  correctAnswer: [String],   // array of correct answers for blanks

  // Comprehension question fields
  subQuestions: [SubQuestionSchema],
});

const FormSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    headerImage: String,
    questions: [QuestionSchema],
  },
  { timestamps: true }
);

export default mongoose.model("Form", FormSchema);
