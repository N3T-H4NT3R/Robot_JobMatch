
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";

// =====================================================
// TYPES
// =====================================================

type ResponseMode = "text" | "voice" | "both";

interface FAQQuestion {
  id: number;
  question: string;
}

interface AnswerResponse {
  answer?: string;
  message?: string;
  success?: boolean;
}

interface ChatMessage {
  id: number;
  type: "user" | "bot";
  text: string;
  mode?: ResponseMode;
}

interface QuestionsResponse {
  questions?: FAQQuestion[];
  results?: FAQQuestion[];
}

// =====================================================
// CONFIGURATION
// =====================================================

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ??
  "http://localhost:8000/api/v1";

const TTS_LANGUAGE = "en";

// =====================================================
// COMPONENT
// =====================================================

export default function RohobotChatbot() {
  const [isAuthenticated, setIsAuthenticated] =
    useState<boolean | null>(null);

  // Chat window
  const [isOpen, setIsOpen] = useState(false);

  // Response mode
  const [currentMode, setCurrentMode] =
    useState<ResponseMode>("both");

  // Questions and messages
  const [questions, setQuestions] = useState<FAQQuestion[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  // Loading states
  const [isLoadingQuestions, setIsLoadingQuestions] = useState(false);
  const [isProcessingQuestion, setIsProcessingQuestion] = useState(false);

  // Audio state
  const [playingMessageId, setPlayingMessageId] =
    useState<number | null>(null);

  // Refs
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const currentAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const requestControllerRef = useRef<AbortController | null>(null);
  const nextMessageIdRef = useRef(0);

  useEffect(() => {
    let active = true;

    fetch("/api/auth/me", {
      cache: "no-store",
      credentials: "same-origin",
    })
      .then((response) => {
        if (active) setIsAuthenticated(response.ok);
      })
      .catch(() => {
        if (active) setIsAuthenticated(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // =====================================================
  // API REQUEST
  // =====================================================

  const apiRequest = async <T,>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> => {
    const response = await fetch(
      `${API_BASE_URL}${endpoint}`,
      {
        ...options,
        headers: {
          Accept: "application/json",
          ...options.headers,
        },
      }
    );

    if (!response.ok) {
      const errorData = await response
        .json()
        .catch(() => null);

      throw new Error(
        errorData?.message ||
          errorData?.detail ||
          `Request failed with status ${response.status}`
      );
    }

    return response.json() as Promise<T>;
  };

  // =====================================================
  // SCROLL CHAT TO BOTTOM
  // =====================================================

  const scrollChatToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, []);

  useEffect(() => {
    scrollChatToBottom();
  }, [
    messages,
    isProcessingQuestion,
    scrollChatToBottom,
  ]);

  // =====================================================
  // STOP AUDIO
  // =====================================================

  const stopAudio = useCallback(() => {
    if (currentAudioRef.current) {
      currentAudioRef.current.pause();
      currentAudioRef.current.currentTime = 0;
      currentAudioRef.current = null;
    }

    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }

    setPlayingMessageId(null);
  }, []);

  // Cleanup audio when component unmounts
  useEffect(() => {
    return () => {
      requestControllerRef.current?.abort();

      if (currentAudioRef.current) {
        currentAudioRef.current.pause();
        currentAudioRef.current = null;
      }

      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
        audioUrlRef.current = null;
      }
    };
  }, []);

  // =====================================================
  // LOAD QUICK QUESTIONS
  // =====================================================

  const loadQuestions = useCallback(async () => {
    if (!isAuthenticated) return;

    setIsLoadingQuestions(true);

    try {
      const response = await apiRequest<
        FAQQuestion[] | QuestionsResponse
      >("/voice/questions/");

      let questionList: FAQQuestion[] = [];

      if (Array.isArray(response)) {
        questionList = response;
      } else if (response.questions) {
        questionList = response.questions;
      } else if (response.results) {
        questionList = response.results;
      }

      setQuestions(questionList);
    } catch (error) {
      console.error(
        "Failed to load questions:",
        error
      );

      setQuestions([]);
    } finally {
      setIsLoadingQuestions(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (isAuthenticated) void Promise.resolve().then(loadQuestions);
  }, [isAuthenticated, loadQuestions]);

  // =====================================================
  // ADD MESSAGE
  // =====================================================

  const addMessage = (
    type: "user" | "bot",
    text: string,
    mode?: ResponseMode
  ): number => {
    nextMessageIdRef.current += 1;
    const id = nextMessageIdRef.current;

    setMessages((previous) => [
      ...previous,
      {
        id,
        type,
        text,
        mode,
      },
    ]);

    return id;
  };

  // =====================================================
  // GENERATE AND PLAY VOICE
  // =====================================================

  const generateVoice = async (
    text: string,
    messageId: number
  ) => {
    stopAudio();

    const controller = new AbortController();
    requestControllerRef.current = controller;

    const timeout = window.setTimeout(() => {
      controller.abort();
    }, 30000);

    try {
      const response = await fetch(
        `${API_BASE_URL}/voice/generate/`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "*/*",
          },
          body: JSON.stringify({
            text,
            language: TTS_LANGUAGE,
          }),
          signal: controller.signal,
        }
      );

      if (!response.ok) {
        throw new Error(
          `Voice generation failed: ${response.status}`
        );
      }

      const audioBlob = await response.blob();

      if (!audioBlob.size) {
        throw new Error("The audio response is empty.");
      }

      const audioUrl = URL.createObjectURL(audioBlob);

      audioUrlRef.current = audioUrl;

      const audio = new Audio(audioUrl);

      currentAudioRef.current = audio;

      audio.onended = () => {
        stopAudio();
      };

      audio.onerror = () => {
        stopAudio();
      };

      setPlayingMessageId(messageId);

      await audio.play();
    } catch (error) {
      console.error("Voice playback error:", error);

      stopAudio();

      if (
        error instanceof DOMException &&
        error.name === "AbortError"
      ) {
        toast.error("Voice generation timed out. Please try again.");
      } else {
        toast.error("Unable to play the voice response. Please try again.");
      }
    } finally {
      window.clearTimeout(timeout);

      if (requestControllerRef.current === controller) {
        requestControllerRef.current = null;
      }
    }
  };

  // =====================================================
  // PROCESS FAQ QUESTION
  // =====================================================

  const processQuestion = async (
    question: FAQQuestion
  ) => {
    if (isProcessingQuestion) return;

    setIsProcessingQuestion(true);

    stopAudio();

    addMessage("user", question.question);

    try {
      const response = await apiRequest<AnswerResponse>(
        "/voice/answer/",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            question_id: question.id,
          }),
        }
      );

      const answer =
        response.answer || response.message;

      if (!answer) {
        throw new Error(
          "No answer was returned by the server."
        );
      }

      addMessage("bot", answer, currentMode);
    } catch (error) {
      console.error("Question error:", error);

      addMessage(
        "bot",
        "Sorry, something went wrong. Please try again.",
        "text"
      );
    } finally {
      setIsProcessingQuestion(false);
    }
  };

  // =====================================================
  // CHAT CONTROLS
  // =====================================================

  const openChat = () => {
    if (!isAuthenticated) return;
    setIsOpen(true);
  };

  const closeChat = () => {
    setIsOpen(false);
    stopAudio();
  };

  const setResponseMode = (mode: ResponseMode) => {
    setCurrentMode(mode);
    stopAudio();
  };

  // =====================================================
  // VOICE BUTTON
  // =====================================================

  const renderVoiceButton = (
    messageId: number,
    text: string
  ) => {
    const isPlaying =
      playingMessageId === messageId;

    return (
      <button
        key={messageId}
        type="button"
        onClick={() => {
          if (isPlaying) {
            stopAudio();
          } else {
            void generateVoice(text, messageId);
          }
        }}
        className="mt-3 flex items-center gap-2 rounded-lg bg-[#ef3474] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#c71350] active:scale-95"
      >
        {isPlaying ? (
          <>
            <span>■</span>
            Stop voice
          </>
        ) : (
          <>
            <span>▶</span>
            Play voice response
          </>
        )}
      </button>
    );
  };

  // =====================================================
  // RENDER
  // =====================================================

  if (isAuthenticated !== true) return null;

  return (
    <>
      {/* ================================================
          FLOATING CHAT ICON
      ================================================ */}

      {!isOpen && (
        <button
          type="button"
          onClick={openChat}
          aria-label="Open Rohobot assistant"
          className="fixed bottom-4 right-4 z-50 flex h-12 w-12 items-center justify-center rounded-full bg-[#315d43] text-white shadow-lg transition hover:scale-105 hover:bg-[#294b38] active:scale-95 sm:bottom-5 sm:right-5"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
          </svg>
        </button>
      )}

      {/* ================================================
          CHAT WINDOW
      ================================================ */}

      {isOpen && (
        <div
          className="
            fixed inset-0 z-50 flex flex-col overflow-hidden bg-white

            sm:inset-auto
            sm:bottom-4 sm:right-4
            sm:h-[min(520px,calc(100dvh-32px))]
            sm:w-[min(360px,calc(100vw-32px))]
            sm:rounded-2xl
            sm:border sm:border-gray-200
            sm:shadow-2xl

            md:h-[min(560px,calc(100dvh-32px))]
            md:w-[380px]

            lg:h-[min(580px,calc(100dvh-32px))]
            lg:w-[400px]

            xl:h-[min(600px,calc(100dvh-40px))]
            xl:w-[420px]
          "
        >
          {/* ============================================
              HEADER
          ============================================ */}

          <div className="flex shrink-0 items-center justify-between bg-[#315d43] px-4 py-3 text-white sm:px-5 sm:py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 8V4H8" />
                  <rect
                    width="16"
                    height="12"
                    x="4"
                    y="8"
                    rx="2"
                  />
                  <path d="M2 14h2m16 0h2M9 13v2m6-2v2" />
                </svg>
              </div>

              <div>
                <h2 className="text-sm font-semibold sm:text-base">
                  Rohobot Assistant
                </h2>

                <p className="text-xs text-green-100">
                  Your career support assistant
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={closeChat}
              aria-label="Close chatbot"
              className="rounded-lg p-2 transition hover:bg-white/15"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="21"
                height="21"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* ============================================
              RESPONSE MODES
          ============================================ */}

          <div className="shrink-0 border-b border-gray-100 bg-white p-3">
            <p className="mb-2 text-xs font-semibold text-gray-500">
              RESPONSE MODE
            </p>

            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ["text", "Text"],
                  ["voice", "Voice"],
                  ["both", "Both"],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setResponseMode(mode)}
                  className={`
                    rounded-lg px-3 py-2 text-sm font-medium transition

                    ${
                      currentMode === mode
                        ? "bg-[#315d43] text-white hover:bg-[#294b38]"
                        : "bg-gray-100 text-[#24352b] hover:bg-[#fff1f6]"
                    }
                  `}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* ============================================
              CHAT MESSAGES
          ============================================ */}

          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-gray-50 px-3 py-4 sm:px-4">
            {messages.length === 0 && (
              <div className="mb-5 rounded-xl border border-[#ffc6d9] bg-[#fff1f6] p-4">
                <h3 className="font-semibold text-[#315d43]">
                  Welcome to Rohobot!
                </h3>

                <p className="mt-1 text-sm text-[#24352b]">
                  Select a question below to get started.
                </p>
              </div>
            )}

            {messages.map((message) => (
              <div
                key={message.id}
                className={`mb-4 flex ${
                  message.type === "user"
                    ? "justify-end"
                    : "justify-start"
                }`}
              >
                <div
                  className={`
                    max-w-[88%] rounded-2xl px-4 py-3 text-sm shadow-sm

                    ${
                      message.type === "user"
                        ? "rounded-br-sm bg-[#315d43] text-white"
                        : "rounded-bl-sm border border-gray-100 bg-white text-[#24352b]"
                    }
                  `}
                >
                  {/* User messages always display text */}
                  {message.type === "user" && (
                    <p className="whitespace-pre-wrap break-words">
                      {message.text}
                    </p>
                  )}

                  {/* Text mode */}
                  {message.type === "bot" &&
                    message.mode === "text" && (
                      <p className="whitespace-pre-wrap break-words">
                        {message.text}
                      </p>
                    )}

                  {/* Voice mode: button only */}
                  {message.type === "bot" &&
                    message.mode === "voice" && (
                      <>
                        <p className="mb-1 text-xs font-semibold text-[#315d43]">
                          Voice response
                        </p>

                        {renderVoiceButton(
                          message.id,
                          message.text
                        )}
                      </>
                    )}

                  {/* Both mode: text and button */}
                  {message.type === "bot" &&
                    message.mode === "both" && (
                      <>
                        <p className="whitespace-pre-wrap break-words">
                          {message.text}
                        </p>

                        {renderVoiceButton(
                          message.id,
                          message.text
                        )}
                      </>
                    )}
                </div>
              </div>
            ))}

            {/* Typing indicator */}
            {isProcessingQuestion && (
              <div className="mb-4 flex justify-start">
                <div className="rounded-xl bg-white px-4 py-3 text-sm text-gray-500 shadow-sm">
                  <span className="animate-pulse">
                    Rohobot is typing...
                  </span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* ============================================
              QUICK QUESTIONS
          ============================================ */}

          <div className="flex max-h-[35%] shrink-0 flex-col border-t border-gray-200 bg-white">
            <div className="flex shrink-0 items-center justify-between px-4 py-3">
              <h3 className="text-sm font-semibold text-[#24352b]">
                Quick Questions
              </h3>

              <button
                type="button"
                onClick={() => void loadQuestions()}
                disabled={isLoadingQuestions}
                className="text-sm font-medium text-[#e91e63] transition hover:text-[#c71350] disabled:opacity-50"
              >
                {isLoadingQuestions
                  ? "Loading..."
                  : "Refresh"}
              </button>
            </div>

            <div className="min-h-0 space-y-2 overflow-y-auto px-4 pb-4">
              {isLoadingQuestions ? (
                <p className="py-3 text-center text-sm text-gray-500">
                  Loading questions...
                </p>
              ) : questions.length > 0 ? (
                questions.map((question) => (
                  <button
                    key={question.id}
                    type="button"
                    disabled={isProcessingQuestion}
                    onClick={() =>
                      void processQuestion(question)
                    }
                    className="
                      block w-full rounded-xl border
                      border-gray-200 px-3 py-3
                      text-left text-sm text-[#24352b]
                      transition

                      hover:border-[#ffc6d9]
                      hover:bg-[#fff1f6]

                      disabled:cursor-not-allowed
                      disabled:opacity-50
                    "
                  >
                    {question.question}
                  </button>
                ))
              ) : (
                <p className="py-3 text-center text-sm text-gray-500">
                  No questions available.
                </p>
              )}
            </div>
          </div>

          {/* ============================================
              FOOTER
          ============================================ */}

          <div className="shrink-0 border-t border-gray-100 bg-white px-4 py-3 text-center">
            <p className="text-xs text-gray-400">
              Powered by{" "}
              <span className="font-semibold text-[#315d43]">
                Rohobot
              </span>
            </p>
          </div>
        </div>
      )}
    </>
  );
}
