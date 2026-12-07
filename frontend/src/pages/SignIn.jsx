import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { api } from "../api";
import { toast } from "react-toastify";

export const SignIn = () => {
  const navi = useNavigate();
  const jwt = localStorage.getItem("jwt");

  useEffect(() => {
    if (jwt) {
      const admin = JSON.parse(localStorage.getItem("admin"));
      if (admin) {
        navi("admin");
      } else {
        toast.success("sucessfully logged in");
        navi("nwhm");
      }
    }
  }, [jwt, navi]);

  const [userType, setUserType] = useState("student");
  const [id, setId] = useState("");
  const [passkey, setPasskey] = useState("");
  const [response, setResponse] = useState(null);

  const handleLogin = async () => {
    const url = `${api}user/login/`;
    const body = {
      id: id,
      user_type: userType,
      password: passkey,
    };

    try {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        toast.error("Failed to login")
        throw new Error(`HTTP error! status: ${res.status}`);
      }

      const data = await res.json();
      setResponse(data.token);
    } catch (error) {
      console.error("There was an error with the request:", error);
    }
  };

  useEffect(() => {
    if (response) {
      localStorage.setItem("jwt", JSON.stringify(response));      
      localStorage.setItem("teacher",JSON.stringify(userType==="staff"));
      localStorage.setItem("admin", JSON.stringify(userType === "admin"));

      if (userType === "admin") {
        navi("admin");
      } else {
        toast.success("sucessfully logged in");
        navi("nwhm");
      }
    }
  }, [response, userType, navi]);

  return (
    <motion.section
      className="bg-gray-50 dark:bg-gray-900 min-h-screen"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.5 }}
    >
      <div className="py-8 px-4 mx-auto max-w-screen-xl lg:py-16 grid lg:grid-cols-2 gap-8 lg:gap-16">
        <motion.div
          className="flex flex-col justify-center mx-7"
          initial={{ x: -100, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ duration: 0.7 }}
        >
          <h1 className="mb-4 text-4xl font-extrabold tracking-tight leading-none text-gray-900 lg:text-5xl dark:text-white">
            CLASS TRACK uses AI to transform education
          </h1>
          <p className="mb-6 text-lg font-normal text-gray-500 lg:text-xl dark:text-gray-400">
            Here at CLASS TRACK we improve classroom management and student
            engagement. We enhance learning outcomes, contributing to workforce
            development and economic growth.
          </p>
        </motion.div>
        <motion.div
          className="w-full lg:max-w-xl p-6 space-y-8 sm:p-8 bg-white rounded-lg shadow-xl dark:bg-gray-800"
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.5 }}
        >
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
            Sign in to Hacktivate
          </h2>
          <form className="mt-8 space-y-6">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2, duration: 0.5 }}
            >
              <label
                htmlFor="email"
                className="block mb-2 text-sm font-medium text-gray-900 dark:text-white"
              >
                Your ID
              </label>
              <input
                onChange={(e) => setId(e.target.value)}
                type="text"
                name="email"
                id="email"
                className="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block w-full p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:placeholder-gray-400 dark:text-white dark:focus:ring-blue-500 dark:focus:border-blue-500"
                placeholder="231801031 or CS123"
                required
              />
            </motion.div>
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3, duration: 0.5 }}
            >
              <label
                htmlFor="password"
                className="block mb-2 text-sm font-medium text-gray-900 dark:text-white"
              >
                Your Password
              </label>
              <input
                onChange={(e) => setPasskey(e.target.value)}
                type="password"
                name="password"
                id="password"
                placeholder="••••••••"
                className="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block w-full p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:placeholder-gray-400 dark:text-white dark:focus:ring-blue-500 dark:focus:border-blue-500"
                required
              />
            </motion.div>
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4, duration: 0.5 }}
            >
              <label
                htmlFor="userType"
                className="block mb-2 text-sm font-medium text-gray-900 dark:text-white"
              >
                Login As
              </label>
              <select
                id="userType"
                onChange={(e) => setUserType(e.target.value)}
                className="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block w-full p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:placeholder-gray-400 dark:text-white dark:focus:ring-blue-500 dark:focus:border-blue-500"
              >
                <option value="student">Student</option>
                <option value="staff">Staff</option>
                <option value="admin">Admin</option>
              </select>
            </motion.div>
            <motion.p
              onClick={handleLogin}
              className="w-full px-5 py-3 text-base font-medium text-center text-white bg-blue-700 rounded-lg hover:bg-blue-800 focus:ring-4 focus:ring-blue-300 sm:w-auto dark:bg-blue-600 dark:hover:bg-blue-700 dark:focus:ring-blue-800 cursor-pointer"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              transition={{ duration: 0.2 }}
            >
              Login to your account
            </motion.p>
          </form>
        </motion.div>
      </div>
    </motion.section>
  );
};
