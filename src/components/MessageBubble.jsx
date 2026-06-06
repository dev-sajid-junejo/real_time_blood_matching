export const MessageBubble = ({ msg }) => {
  const isUser = msg.role === "user";
  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"} mb-3`}>
      {!isUser && (
        <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center mr-2 flex-shrink-0 mt-1">
          <span className="text-red-600 text-xs font-bold">AI</span>
        </div>
      )}
      <div
        className={`max-w-[78%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed shadow-sm ${
          isUser
            ? "bg-red-600 text-white rounded-br-sm"
            : "bg-white text-gray-800 rounded-bl-sm border border-gray-100"
        }`}
      >
        <p>{msg.text}</p>
        <p className={`text-[10px] mt-1 text-right ${isUser ? "text-red-200" : "text-gray-400"}`}>
          {msg.time}
        </p>
      </div>
    </div>
  );
};