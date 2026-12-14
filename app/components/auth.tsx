import styles from "./auth.module.scss";
import { IconButton } from "./button";
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ACCESS_CODE_PREFIX, Path } from "../constant";
import { useAccessStore } from "../store";
import Locale from "../locales";
import BotIcon from "../icons/bot.svg";
import { getClientConfig } from "../config/client";
import { PasswordInput } from "./ui-lib";
import LeftIcon from "@/app/icons/left.svg";
import clsx from "clsx";

export function AuthPage() {
  const navigate = useNavigate();
  const accessStore = useAccessStore();
  const [code, setCode] = useState("");
  const [openai, setOpenai] = useState("");
  const [google, setGoogle] = useState("");
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");
  const personal = !accessStore.hideUserApiKey;
  const shared = code.trim();
  const hasPersonalKey = personal && (openai.trim() || google.trim());

  useEffect(() => {
    if (getClientConfig()?.isApp) navigate(Path.Settings);
  }, [navigate]);

  async function confirm() {
    if (checking || (!shared && !hasPersonalKey)) return;
    setChecking(true);
    setError("");
    try {
      if (shared) {
        const check = await fetch("/api/access", {
          method: "POST",
          cache: "no-store",
          redirect: "error",
          headers: { Authorization: "Bearer " + ACCESS_CODE_PREFIX + shared },
        });
        if (check.status !== 204) {
          setError(Locale.Auth.CheckFailed);
          return;
        }
      }
      accessStore.update((access) => {
        access.accessCode = shared;
        access.useCustomConfig = false;
        if (!shared && personal) {
          if (openai.trim()) access.openaiApiKey = openai.trim();
          if (google.trim()) access.googleApiKey = google.trim();
        }
      });
      navigate(Path.Chat);
    } catch {
      setError(Locale.Auth.CheckFailed);
    } finally {
      setChecking(false);
    }
  }

  const input = (
    label: string,
    value: string,
    update: (text: string) => void,
  ) => (
    <PasswordInput
      style={{ margin: "3vh 0" }}
      aria={Locale.Settings.ShowPassword}
      aria-label={label}
      value={value}
      disabled={checking}
      placeholder={label}
      onChange={(event) => {
        setError("");
        update(event.currentTarget.value);
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter" && !event.nativeEvent.isComposing)
          void confirm();
      }}
    />
  );

  return (
    <div className={styles["auth-page"]}>
      <div className={styles["auth-header"]}>
        <IconButton
          icon={<LeftIcon />}
          text={Locale.Auth.Return}
          onClick={() => navigate(Path.Home)}
        />
      </div>
      <div className={clsx("no-dark", styles["auth-logo"])}>
        <BotIcon />
      </div>
      {accessStore.needCode && (
        <>
          <div className={styles["auth-title"]}>{Locale.Auth.Title}</div>
          <div className={styles["auth-tips"]}>{Locale.Auth.Tips}</div>
          {input(Locale.Auth.Input, code, setCode)}
        </>
      )}
      {personal && !shared && (
        <>
          <div className={styles["auth-tips"]}>{Locale.Auth.SubTips}</div>
          {input(
            Locale.Settings.Access.OpenAI.ApiKey.Placeholder,
            openai,
            setOpenai,
          )}
          {input(
            Locale.Settings.Access.Google.ApiKey.Placeholder,
            google,
            setGoogle,
          )}
        </>
      )}
      {!accessStore.needCode && !personal && (
        <p role="alert">{Locale.Auth.Unconfigured}</p>
      )}
      {error && <p role="alert">{error}</p>}
      <div className={styles["auth-actions"]}>
        <IconButton
          text={Locale.Auth.Confirm}
          type="primary"
          onClick={confirm}
          disabled={checking || (!shared && !hasPersonalKey)}
        />
      </div>
    </div>
  );
}
