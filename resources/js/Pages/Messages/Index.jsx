import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, useForm, router } from '@inertiajs/react';
import { useState, useEffect, useRef } from 'react';
import UserAvatar from '@/Ui/UserAvatar';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import TableActions from '@/Ui/TableActions';
import EntityReferencePicker from '@/Components/EntityReferencePicker';
import ReferenceTag from '@/Components/ReferenceTag';
import axios from 'axios';
import { formatTime } from '@/Utils/dateUtils';
import useConfirmAction from '@/Hooks/useConfirmAction';
import { BUTTON_ACCENT_SM, BUTTON_SM } from '@/Ui/Buttons';
import { cx } from '@/Ui/tones';
import Icon from '@/Ui/Icon';

export default function Index({ messages, users, filters = {}, auth }) {
    const confirmAction = useConfirmAction();
    const [selectedUser, setSelectedUser] = useState(null);
    const [entities, setEntities] = useState({});
    const [selectedEntities, setSelectedEntities] = useState([]);
    const [contactSearch, setContactSearch] = useState(filters.search || '');
    const showArchived = filters.archived || false;
    const textareaRef = useRef(null);

    const applyContactSearch = (value = contactSearch) => {
        router.get(
            route('messages.index'),
            {
                search: value || undefined,
                archived: showArchived ? 1 : undefined,
            },
            { preserveState: true, preserveScroll: true },
        );
    };

    const toggleArchived = () => {
        router.get(
            route('messages.index'),
            {
                search: contactSearch || undefined,
                archived: showArchived ? undefined : 1,
            },
            { preserveState: true, preserveScroll: true },
        );
    };

    const archiveConversation = async () => {
        if (!selectedUser || !(await confirmAction('Archive this conversation?'))) return;
        router.post(route('messages.archive', selectedUser.user_id));
    };

    const unarchiveConversation = () => {
        if (!selectedUser) return;
        router.post(route('messages.unarchive', selectedUser.user_id));
    };

    const deleteConversation = async () => {
        if (!selectedUser || !(await confirmAction('Permanently delete this entire conversation?'))) return;
        router.delete(route('messages.destroy-conversation', selectedUser.user_id));
    };

    const deleteMessage = async (id) => {
        if (!(await confirmAction('Delete this message?'))) return;
        router.delete(route('messages.destroy', id), { preserveScroll: true });
    };

    const { data, setData, post, processing, reset } = useForm({
        receiver_id: '',
        content: '',
        metadata: {
            references: [],
        },
    });

    const messagesEndRef = useRef(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages, selectedUser]);

    useEffect(() => {
        if (selectedUser) {
            setData('receiver_id', selectedUser.user_id);
            // Mark as read
            if (selectedUser.unread_count > 0) {
                router.post(route('messages.mark-all-read', selectedUser.user_id), {}, { preserveScroll: true });
            }
        }
    }, [selectedUser]);

    useEffect(() => {
        // Fetch referenceable entities
        axios.get(route('messages.entities')).then((res) => {
            setEntities(res.data);
        });
    }, []);

    // Shortcut detection: typing @type:: into the composer opens the picker
    // pre-filtered to that type. The shortcut list is derived from the
    // entities payload so it stays in sync with backend permissions.
    useEffect(() => {
        const shortcuts = {
            '@p::': 'patients',
            '@a::': 'appointments',
            '@c::': 'consultations',
            '@l::': 'lab_requests',
            '@m::': 'medications',
        };
        const content = data.content;
        for (const [trigger, type] of Object.entries(shortcuts)) {
            if (content.endsWith(trigger)) {
                setData((prev) => ({ ...prev, _pendingShortcut: type }));
                break;
            }
        }
    }, [data.content]);

    const sendMessage = (e) => {
        e.preventDefault();
        post(route('messages.store'), {
            onSuccess: () => {
                reset('content');
                setSelectedEntities([]);
                setData('metadata', { references: [] });
            },
        });
    };

    const handleAddReference = (entity) => {
        // Prevent duplicates.
        if (selectedEntities.some((e) => e.id === entity.id && e.type === entity.type)) {
            return;
        }
        const newRefs = [...selectedEntities, { ...entity, type: entity.type }];
        setSelectedEntities(newRefs);
        setData('metadata', { references: newRefs });

        // Strip shortcut trigger if present.
        const triggers = ['@p::', '@a::', '@c::', '@l::', '@m::'];
        let newContent = data.content;
        for (const t of triggers) {
            if (newContent.endsWith(t)) {
                newContent = newContent.slice(0, -t.length);
                break;
            }
        }
        setData('content', newContent);
    };

    const removeReference = (reference) => {
        const newRefs = selectedEntities.filter((e) => !(e.id === reference.id && e.type === reference.type));
        setSelectedEntities(newRefs);
        setData('metadata', { references: newRefs });
    };

    const conversationMessages = selectedUser
        ? messages.filter((m) => m.sender_id === selectedUser.user_id || m.receiver_id === selectedUser.user_id)
        : [];

    return (
        <AuthenticatedLayout headerTitle="Direct messages" breadcrumbs={[{ label: 'Messages', active: true }]}>
            <Head title="Messages" />

            <UnifiedToolbar
                actions={[
                    {
                        label: 'New message',
                        icon: 'paper-plane',
                        onClick: () => {
                            setSelectedUser(null);
                            if (textareaRef.current) textareaRef.current.focus();
                        },
                        color: 'primary',
                    },
                    {
                        label: showArchived ? 'View inbox' : 'View archived',
                        icon: showArchived ? 'inbox' : 'archive',
                        onClick: toggleArchived,
                        color: showArchived ? 'warning' : 'gray',
                    },
                ]}
            />

            <div className="py-0">
                <div
                    className="bg-surface rounded-2xl shadow-sm overflow-hidden flex"
                    style={{ height: 'calc(100vh - 250px)' }}
                >
                    {/* Contacts List */}
                    <div className="w-1/3 border-r border-tone-100 flex flex-col">
                        <div className="p-6 border-b border-tone-100 space-y-2">
                            <div className="relative">
                                <Icon
                                    name="search"
                                    className="pointer-events-none absolute left-4 top-1/2 z-20 -translate-y-1/2 text-muted"
                                />
                                <input
                                    type="text"
                                    placeholder="Search people…"
                                    aria-label="Search people"
                                    value={contactSearch}
                                    onChange={(e) => setContactSearch(e.target.value)}
                                    onKeyDown={(e) => e.key === 'Enter' && applyContactSearch()}
                                    className="w-full pl-10 pr-4 py-2 bg-tint border-0 rounded-full text-sm focus:outline-none focus:ring-2 focus:ring-accent"
                                />
                            </div>
                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    onClick={() => applyContactSearch()}
                                    className={cx(BUTTON_SM, 'flex-1')}
                                >
                                    Search
                                </button>
                                <button
                                    type="button"
                                    onClick={toggleArchived}
                                    aria-pressed={showArchived}
                                    className={cx(showArchived ? BUTTON_ACCENT_SM : BUTTON_SM, 'flex-1 justify-center')}
                                >
                                    <Icon name={showArchived ? 'inbox' : 'archive'} className="mr-1" />
                                    {showArchived ? 'Inbox' : 'Archived'}
                                </button>
                            </div>
                        </div>
                        <div className="flex-1 overflow-y-auto">
                            {users.length === 0 && (
                                <div className="p-6 text-center text-muted text-sm">
                                    {showArchived
                                        ? 'No archived conversations.'
                                        : 'No conversations yet. Search to start a new message.'}
                                </div>
                            )}
                            {users.map((u) => (
                                <button
                                    key={u.user_id}
                                    type="button"
                                    onClick={() => setSelectedUser(u)}
                                    aria-current={selectedUser?.user_id === u.user_id ? 'true' : undefined}
                                    className={`w-full p-6 flex items-center gap-3 transition-colors relative border-0 border-b border-tone-100 bg-transparent text-left ${selectedUser?.user_id === u.user_id ? 'bg-accent/5 border-r-4 border-accent' : ''}`}
                                >
                                    <div className="h-10 w-10 shrink-0">
                                        <UserAvatar user={u} size="sm" />
                                    </div>
                                    <div className="text-left truncate flex-1">
                                        <div className="font-semibold text-ink text-sm flex justify-between items-center">
                                            <span>
                                                {u.first_name} {u.last_name}
                                            </span>
                                            {u.unread_count > 0 && (
                                                <span className="min-w-4.5 rounded-full bg-red-700 px-1.5 py-0.5 text-center text-[10px] text-white">
                                                    {u.unread_count}
                                                </span>
                                            )}
                                        </div>
                                        <div className="text-xs text-muted truncate">@{u.username}</div>
                                    </div>
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Chat Area */}
                    <div className="flex flex-1 flex-col bg-tint/30">
                        {selectedUser ? (
                            <>
                                {/* Header */}
                                <div className="p-6 bg-surface border-b border-tone-100 flex items-center gap-3 shadow-sm z-10 justify-between">
                                    <div className="flex items-center gap-3">
                                        <div className="h-10 w-10 shrink-0">
                                            <UserAvatar user={selectedUser} size="sm" />
                                        </div>
                                        <div>
                                            <div className="font-semibold text-ink">
                                                {selectedUser.first_name} {selectedUser.last_name}
                                            </div>
                                            <div className="text-xs text-muted">@{selectedUser.username}</div>
                                        </div>
                                    </div>
                                    <TableActions
                                        actions={[
                                            showArchived
                                                ? {
                                                      icon: 'inbox',
                                                      label: 'Restore conversation',
                                                      onClick: unarchiveConversation,
                                                  }
                                                : {
                                                      icon: 'archive',
                                                      label: 'Archive conversation',
                                                      onClick: archiveConversation,
                                                  },
                                            {
                                                icon: 'trash',
                                                label: 'Delete conversation',
                                                color: 'danger',
                                                onClick: deleteConversation,
                                            },
                                        ]}
                                    />
                                </div>

                                {/* Messages View */}
                                <div className="flex-1 overflow-y-auto p-6 space-y-6 flex flex-col">
                                    {conversationMessages
                                        .slice()
                                        .reverse()
                                        .map((m) => {
                                            const isOwn = m.sender_id === auth.user.user_id;
                                            return (
                                                <div
                                                    key={m.id}
                                                    className={`max-w-[75%] rounded-2xl p-6 shadow-sm relative group ${
                                                        isOwn
                                                            ? 'ml-auto rounded-tr-none bg-accent text-white'
                                                            : 'bg-surface text-ink rounded-tl-none border border-tone-100'
                                                    }`}
                                                >
                                                    {isOwn && (
                                                        <button
                                                            type="button"
                                                            onClick={() => deleteMessage(m.id)}
                                                            className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-surface text-red-700 border border-tone-100 shadow-sm opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100"
                                                            title="Delete message"
                                                            aria-label="Delete message"
                                                        >
                                                            <Icon name="times" className="text-xs" />
                                                        </button>
                                                    )}
                                                    <p className="mb-2 text-sm leading-relaxed">{m.content}</p>

                                                    {/* References Rendering */}
                                                    {m.metadata?.references?.length > 0 && (
                                                        <div className="mt-2 space-y-2 border-t pt-2 border-white/20">
                                                            {m.metadata.references.map((ref, idx) => (
                                                                <ReferenceTag
                                                                    key={`${m.id}-${idx}-${ref.type}-${ref.id}`}
                                                                    reference={ref}
                                                                    variant="message"
                                                                    isOwnMessage={isOwn}
                                                                />
                                                            ))}
                                                        </div>
                                                    )}

                                                    <small
                                                        className={`text-[10px] block mt-1 ${
                                                            isOwn ? 'text-right text-white/75' : 'text-muted'
                                                        }`}
                                                    >
                                                        {formatTime(m.created_at)}
                                                    </small>
                                                </div>
                                            );
                                        })}
                                    <div ref={messagesEndRef} />
                                    {conversationMessages.length === 0 && (
                                        <div className="h-full flex flex-col items-center justify-center text-center py-20">
                                            <Icon name="comments" className="mb-6 text-6xl text-faint" />
                                            <p className="font-semibold">
                                                No messages yet with {selectedUser.first_name}.
                                            </p>
                                            <p className="text-sm">Start the conversation below!</p>
                                        </div>
                                    )}
                                </div>

                                {/* Input */}
                                <div className="p-6 bg-surface border-t border-tone-100 shadow-[0_-4px_10px_rgba(0,0,0,0.02)]">
                                    {/* Selected References Tags */}
                                    {selectedEntities.length > 0 && (
                                        <div className="flex flex-wrap gap-2 mb-4">
                                            {selectedEntities.map((ent) => (
                                                <ReferenceTag
                                                    key={`${ent.type}-${ent.id}`}
                                                    reference={ent}
                                                    variant="input"
                                                    onRemove={removeReference}
                                                />
                                            ))}
                                        </div>
                                    )}

                                    <form onSubmit={sendMessage} className="flex gap-3 items-end">
                                        <div className="flex-1 relative">
                                            <textarea
                                                ref={textareaRef}
                                                rows="1"
                                                value={data.content}
                                                onChange={(e) => setData('content', e.target.value)}
                                                placeholder="Type your message… (try @p:: for patients)"
                                                aria-label="Message"
                                                className="min-h-12 w-full resize-none rounded-2xl border-0 bg-tint py-4 pl-4 pr-14 focus:outline-none focus:ring-2 focus:ring-accent"
                                                disabled={processing}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter' && !e.shiftKey) {
                                                        e.preventDefault();
                                                        sendMessage(e);
                                                    }
                                                }}
                                            />
                                            <div className="absolute right-2 bottom-2">
                                                <EntityReferencePicker
                                                    entities={entities}
                                                    onSelect={handleAddReference}
                                                />
                                            </div>
                                        </div>
                                        <button
                                            type="submit"
                                            aria-label="Send message"
                                            disabled={processing || !data.content.trim()}
                                            className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent text-white shadow-lg shadow-accent/20 transition-transform hover:scale-105 active:scale-95 disabled:opacity-50"
                                        >
                                            <Icon name="paper-plane" />
                                        </button>
                                    </form>
                                </div>
                            </>
                        ) : (
                            <div className="flex-1 flex flex-col items-center justify-center text-center">
                                <div className="mb-8 flex h-48 w-48 items-center justify-center rounded-full bg-tint">
                                    <Icon name="paper-plane" className="text-6xl text-muted" />
                                </div>
                                <h2 className="text-2xl font-semibold text-ink">Messages</h2>
                                <p className="max-w-xs mx-auto text-muted">
                                    Pick a colleague or patient to start a secure conversation. You can reference
                                    clinical records using the plus button.
                                </p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}

Index.layout = AuthenticatedLayout.persistent;
