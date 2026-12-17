import axios from "axios";

const restBaseUrl = import.meta.env.PROD
  ? ""
  : import.meta.env.VITE_REACT_APP_REST_BASE_URL;

const axiosInstance = axios.create({
  baseURL: `${restBaseUrl}/api`,
  timeout: 5000, // Set a timeout value in milliseconds
  headers: {
    "Content-Type": "application/json", // Set the default content type
  },
  withCredentials: true, // Send cookies when making cross-origin requests
});

export default axiosInstance;
