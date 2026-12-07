import { createContext, useContext } from "react";
import { toast } from "react-toastify";

// Create a Context for the toast system
const ToastContext = createContext();

// Toast Provider component
export const ToastProvider = ({ children }) => {
  const showToast = (message, options = {}) => {
    toast(message, options);
  };

  const showSuccessToast = (message) => {
    showToast(message, { type: "success" });
  };

  const showErrorToast = (message) => {
    showToast(message, { type: "error" });
  };

  const showWarningToast = (message) => {
    showToast(message, { type: "warning" });
  };

  const showInfoToast = (message) => {
    showToast(message, { type: "info" });
  };

  return (
    <ToastContext.Provider
      value={{
        showToast,
        showSuccessToast,
        showErrorToast,
        showWarningToast,
        showInfoToast,
      }}
    >
      {children}
    </ToastContext.Provider>
  );
};

// Custom hook to use the toast system
export const useToast = () => {
  return useContext(ToastContext);
};
