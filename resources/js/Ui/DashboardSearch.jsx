import { useEffect, useRef } from 'react';
import { usePageFrame } from '@/Shell/page';

/** How long after the last letter the page's search runs. */
const PAUSE = 450;

/**
 * A list page's search, on the page's toolbar as on every OKJT dashboard. It
 * draws nothing here: it hands the field to the page's frame. The page runs
 * the search (`onSubmit(value)`, usually a visit with the query) once the
 * typing pauses; `onChange` follows the typing.
 */
export default function DashboardSearch({ placeholder = 'Search', value = '', onChange, onSubmit }) {
    const setSearch = usePageFrame()?.setSearch;
    const timer = useRef();
    const latest = useRef();
    latest.current = { onChange, onSubmit };

    useEffect(() => {
        setSearch?.({
            placeholder,
            value: value ?? '',
            onChange: (text) => {
                latest.current.onChange?.(text);
                clearTimeout(timer.current);
                timer.current = setTimeout(() => latest.current.onSubmit?.(text), PAUSE);
            },
        });
    }, [setSearch, placeholder, value]);
    useEffect(
        () => () => {
            clearTimeout(timer.current);
            setSearch?.(null);
        },
        [setSearch],
    );

    return null;
}
