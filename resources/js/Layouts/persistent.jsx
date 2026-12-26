import { createContext, useCallback, useContext, useState } from 'react';
import { createPortal } from 'react-dom';

/**
 * Persistent layouts: the shell (sidebar, header, footer…) is mounted once and
 * stays mounted while the user moves between pages that share it; only the
 * page content inside it is re-rendered.
 *
 *   const shell = definePersistentLayout(AppShell);
 *   export default function MyLayout(props) { return shell.wrap(<Content {...props} />); }
 *   MyLayout.persistent = shell.layout;      // Page.layout = MyLayout.persistent
 *
 * `wrap` renders the shell itself when the page was not given the persistent
 * layout (e.g. a page rendered on its own in a test), so both paths look the same.
 */
export function definePersistentLayout(Shell) {
    const InShell = createContext(false);

    function Persistent({ children }) {
        return (
            <InShell.Provider value={true}>
                <Shell>{children}</Shell>
            </InShell.Provider>
        );
    }

    function Wrap({ children }) {
        return useContext(InShell) ? children : <Persistent>{children}</Persistent>;
    }

    return {
        layout: (page) => <Persistent>{page}</Persistent>,
        wrap: (content) => <Wrap>{content}</Wrap>,
    };
}

/**
 * Named areas of a shell that each page fills in, e.g. the picture beside the
 * sign-in form. The shell renders <Slot name="aside" />, the page <Fill name="aside">…</Fill>.
 */
const SlotContext = createContext(null);

export function SlotProvider({ children }) {
    const [nodes, setNodes] = useState({});
    const register = useCallback(
        (name, node) => setNodes((current) => (current[name] === node ? current : { ...current, [name]: node })),
        [],
    );

    return <SlotContext.Provider value={{ nodes, register }}>{children}</SlotContext.Provider>;
}

export function Slot({ name, as: Tag = 'div', ...props }) {
    const register = useContext(SlotContext)?.register;
    const ref = useCallback((node) => register?.(name, node), [register, name]);

    return <Tag ref={ref} {...props} />;
}

export function Fill({ name, children }) {
    const node = useContext(SlotContext)?.nodes[name];

    return node ? createPortal(children, node) : null;
}

/** Renders fixed-position UI (toolbars, dialogs) at the end of <body>, outside any transformed container. */
export function BodyPortal({ children }) {
    return typeof document === 'undefined' ? children : createPortal(children, document.body);
}
