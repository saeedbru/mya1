import React from "react";
import styles from "./DateInputL10n.module.css";
import { getLocale } from "../../i18n";
import { toDisplayDate } from "../../utils/date";
import DatePicker from "react-multi-date-picker";
import DateObject from "react-date-object";
import persian from "react-date-object/calendars/persian";
import persian_fa from "react-date-object/locales/persian_fa";
import gregorian from "react-date-object/calendars/gregorian";
import gregorian_en from "react-date-object/locales/gregorian_en";
import TextField from "@mui/material/TextField";

/**
 * Locale-aware wrapper around native <input type="date">.
 *
 * Contract
 * - Props:
 *   - value: string | null (YYYY-MM-DD)
 *   - onChange: (val: string) => void
 *   - id, name, className, disabled, min, max, placeholder, style
 *   - inputClassName: optional extra class for the input itself
 *   - showHint: boolean (default true) — show localized hint under input when locale is 'fa'
 * - Behavior:
 *   - Keeps underlying data format as YYYY-MM-DD (Gregorian) for compatibility
 *   - When locale is 'fa' and value is present, shows a small RTL hint with Jalali date using toDisplayDate
 */
export default function DateInputL10n({
    value,
    onChange,
    id,
    name,
    className,
    inputClassName,
    disabled,
    min,
    max,
    placeholder,
    style,
    showHint = true,
    ...rest
}) {
    const locale = getLocale();
    const isFa = String(locale || "").toLowerCase().startsWith("fa");
    // no local open state when using library DatePicker in FA

    // Helpers for react-multi-date-picker (Jalali)
    const toPickerValueFa = (ymd) => {
        try {
            if (!ymd) return null;
            const [y, m, d] = ymd.split("-").map((x) => parseInt(x, 10));
            if (!y || !m || !d) return null;
            // Construct as Gregorian, then convert to Persian
            const base = new DateObject({ calendar: gregorian, locale: gregorian_en, year: y, month: m, day: d });
            return base.convert(persian).setLocale(persian_fa);
        } catch {
            return null;
        }
    };
    const fromPickerValueFa = (val) => {
        try {
            if (!val) return "";
            // val is a DateObject in Persian calendar; convert to Gregorian and format
            const g = val.convert(gregorian).setLocale(gregorian_en);
            return g.format("YYYY-MM-DD");
        } catch {
            return "";
        }
    };

    const handleNativeChange = (e) => {
        const v = e?.target?.value;
        onChange && onChange(v || "");
    };

    return (
        <div className={`${styles.wrap} ${className || ""}`} style={style}>
            {isFa ? (
                <DatePicker
                    value={toPickerValueFa(value)}
                    onChange={(val) => onChange && onChange(fromPickerValueFa(val))}
                    calendar={persian}
                    locale={persian_fa}
                    inputClass={inputClassName}
                    placeholder={placeholder}
                    disabled={disabled}
                    minDate={toPickerValueFa(min)}
                    maxDate={toPickerValueFa(max)}
                    format="YYYY/MM/DD"
                />
            ) : (
                <TextField
                    id={id}
                    name={name}
                    type="date"
                    value={value || ""}
                    onChange={handleNativeChange}
                    disabled={disabled}
                    inputProps={{ lang: undefined, min, max }}
                    placeholder={placeholder}
                    size="small"
                    className={inputClassName}
                    {...rest}
                />
            )}
            {showHint && isFa && value ? (
                <div className={styles.localizedHint} dir="rtl">
                    {toDisplayDate(value, locale)}
                </div>
            ) : null}
        </div>
    );
}
