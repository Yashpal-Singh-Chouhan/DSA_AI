type QuestionCardProps = {
  question: string;
  options: string[];
  selectedOption: string;
  onSelect: (option: string) => void;
};

export default function QuestionCard({
  question,
  options,
  selectedOption,
  onSelect,
}: QuestionCardProps) {
  return (
    <div className="bg-white text-black p-8 rounded-xl shadow-lg w-full max-w-xl">
      <h2 className="text-2xl font-bold mb-6">{question}</h2>

      <div className="flex flex-col gap-3">
        {options.map((option) => (
          <button
            key={option}
            onClick={() => onSelect(option)}
            className={`border p-3 rounded-lg text-left transition
              ${
                selectedOption === option
                  ? "bg-black text-white"
                  : "hover:bg-gray-100"
              }`}
          >
            {option}
          </button>
        ))}
      </div>
    </div>
  );
}