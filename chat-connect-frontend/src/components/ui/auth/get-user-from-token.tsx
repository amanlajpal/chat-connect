import axiosInstance from "@/connections/axiosInstance";
import { setAuthentication } from "@/store/authenticationSlice";
import { setUser } from "@/store/userSlice";
import { setStompAuthToken } from "@/connections/stompClient";
import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";

const GetUserFromToken = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [isStartingBackend, setIsStartingBackend] = useState(false);

  useEffect(() => {
    const requestController = new AbortController();
    const startupMessageTimer = window.setTimeout(() => {
      setIsStartingBackend(true);
    }, 4000);

    const getToken = async () => {
      try {
        const backendUrl = axiosInstance.defaults.baseURL?.replace(/\/$/, "");
        const healthResponse = await fetch(
          `${backendUrl}/v1/health`,
          { signal: requestController.signal }
        );
        if (!healthResponse.ok) {
          throw new Error(`Backend health check failed: ${healthResponse.status}`);
        }

        const response = await axiosInstance.get("/v1/getUserFromToken", {
          signal: requestController.signal,
        });
        const userRegistered = response?.data?.data;
        const token = response?.data?.token;
        if (userRegistered?.id && typeof token !== "string") {
          throw new Error("Session response did not include chat authentication.");
        }
        if (typeof token === "string") {
          setStompAuthToken(token);
        }
        dispatch(
          setUser({
            id: userRegistered?.id,
            firstName: userRegistered?.firstName,
            lastName: userRegistered?.lastName,
            phoneNumber: userRegistered?.phoneNumber,
            email: userRegistered?.email,
            profilePhoto: userRegistered?.profilePhoto,
            createdAt: userRegistered?.createdAt,
          })
        );
        if (userRegistered?.id) {
          dispatch(
            setAuthentication({
              isAuthenticated: true,
              isTokenVerified: true,
            })
          );
          navigate("/home");
        }
      } catch (error) {
        if (requestController.signal.aborted) return;
        console.log(error, "error!");
        dispatch(
          setAuthentication({
            isAuthenticated: false,
            isTokenVerified: true,
          })
        );
        navigate("/");
      } finally {
        window.clearTimeout(startupMessageTimer);
      }
    };

    getToken();
    return () => {
      requestController.abort();
      window.clearTimeout(startupMessageTimer);
    };
  }, [dispatch, navigate]);

  return (
    <div
      className="flex h-screen items-center justify-center"
      role="status"
      aria-live="polite"
    >
      <p className="text-muted-foreground">
        {isStartingBackend
          ? "Starting the chat server. This can take up to a minute on Render Free."
          : "Connecting to the chat server..."}
      </p>
    </div>
  );
};

export default GetUserFromToken;
