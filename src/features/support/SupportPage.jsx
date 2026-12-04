import { useUnsavedChanges } from '../../hooks/useUnsavedChanges.js';
import { Select } from '../../components/ui/Select.jsx';
import { AdminPageHeader } from '../admin/AdminPageHeader.jsx';
import { MessagesSquare, RefreshCw, ArrowLeft, Send, Inbox, UserRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useAuth } from '../auth/useAuth.js';
import { useResource } from '../../hooks/useResource.js';
import { api } from '../../lib/api.js';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Pagination } from '../../components/ui/Pagination.jsx';
import { ErrorState, LoadingState } from '../../components/ui/States.jsx';
import './support.css';
export function SupportPage() {
  const { user } = useAuth();
  const admin = user.role === 'ADMIN';
  const [params, setParams] = useSearchParams();
  const selected = params.get('ticket');
  const [page, setPage] = useState(1),
    [messagePage, setMessagePage] = useState(1),
    [status, setStatus] = useState('ALL');
  const [subject, setSubject] = useState(''),
    [body, setBody] = useState(''),
    [drafts, setDrafts] = useState({});
  useUnsavedChanges(Boolean(subject || body || Object.values(drafts).some(Boolean)));
  const reply = drafts[selected] || '';
  const setReply = (value) => setDrafts((previous) => ({ ...previous, [selected]: value }));
  const [creating, setCreating] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const list = useResource(`/support?page=${page}&status=${status}`);
  const thread = useResource(selected ? `/support/${selected}?page=${messagePage}` : null);
  const refreshList = list.refresh,
    refreshThread = thread.refresh;
  useEffect(() => {
    const timer = setInterval(() => {
      if (!document.hidden) {
        refreshList();
        refreshThread();
      }
    }, 30000);
    return () => clearInterval(timer);
  }, [refreshList, refreshThread]);
  function select(id) {
    if ((id || null) !== selected) setParams(id ? { ticket: id } : {});
    setMessagePage(1);
    setError('');
    setCreating(false);
  }
  async function submit(event, action) {
    event?.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      if (action === 'create') {
        const result = await api('/support', { method: 'POST', body: { subject, body } });
        setSubject('');
        setBody('');
        select(result.ticket.id);
      } else if (action === 'reply') {
        await api(`/support/${selected}/messages`, { method: 'POST', body: { body: reply } });
        setReply('');
        setMessagePage(Math.max(1, Math.ceil(((thread.data?.pagination.total || 0) + 1) / 30)));
      } else {
        await api(`/support/${selected}/status`, { method: 'PATCH', body: { status: action } });
      }
      list.refresh();
      thread.refresh();
      window.dispatchEvent(new Event('notifications-changed'));
    } catch (reason) {
      setError(reason.message);
    } finally {
      setBusy(false);
    }
  }
  const ticket = thread.data?.ticket;
  return (
    <div className={`support-page ${selected || creating ? 'has-conversation' : ''}`}>
      {admin ? (
        <AdminPageHeader
          title="Customer support"
          description="Review customer questions and reply to each conversation."
          icon={MessagesSquare}
        >
          <Button
            disabled={list.loading || thread.loading}
            onClick={() => {
              refreshList();
              refreshThread();
            }}
          >
            <RefreshCw size={14} /> Refresh tickets
          </Button>
        </AdminPageHeader>
      ) : (
        <header className="flex flex-wrap justify-between items-center gap-3 mb-6">
          <div>
            <h1 className="text-2xl font-semibold">{admin ? 'Customer support' : 'Support'}</h1>
            <p className="text-sm text-slate-400 mt-2">
              {admin
                ? 'Review customer questions and reply to each conversation.'
                : 'Open a ticket and get help from our team.'}
            </p>
          </div>
          {!admin && (
            <Button
              onClick={() => {
                select(null);
                setCreating(true);
              }}
            >
              New ticket
            </Button>
          )}
        </header>
      )}

      {error && (
        <p role="alert" className="text-rose-300 mb-4">
          {error}
        </p>
      )}
      <div className="support-grid">
        <Card className="support-list">
          <div className="support-inbox-heading">
            <div>
              <MessagesSquare size={18} />
              <h2>Conversations</h2>
            </div>
            <span>{list.data?.pagination.total ?? 0}</span>
          </div>
          <Select
            label="Ticket status"
            value={status}
            onChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
            options={[
              { value: 'ALL', label: 'All tickets' },
              { value: 'OPEN', label: 'Open' },
              { value: 'CLOSED', label: 'Closed' },
            ]}
          />

          {list.error && <ErrorState error={list.error} onRetry={list.refresh} />}
          {list.loading && !list.data && <LoadingState />}
          {list.data?.tickets.length === 0 && (
            <div className="support-list-empty">
              <Inbox size={24} />
              <strong>No tickets yet</strong>
              <p>New conversations will appear here.</p>
            </div>
          )}
          <div className="mt-4 space-y-2">
            {list.data?.tickets.map((item) => (
              <button
                className={`support-ticket ${selected === item.id ? 'selected' : ''}`}
                key={item.id}
                aria-pressed={selected === item.id}
                onClick={() => select(item.id)}
              >
                <div className="support-ticket-top">
                  <strong>{item.subject}</strong>
                  <span className={`support-status ${item.status.toLowerCase()}`}>
                    {item.status === 'OPEN' ? 'Open' : 'Closed'}
                  </span>
                </div>
                {admin && (
                  <span className="support-ticket-customer">
                    <UserRound size={12} />
                    {item.customerName}
                  </span>
                )}
                <span className="support-waiting">
                  {item.status === 'CLOSED'
                    ? 'Conversation resolved'
                    : item.waitingOn === 'ADMIN'
                      ? 'Awaiting support reply'
                      : 'Support replied'}
                </span>
                <time>{new Date(item.updatedAt).toLocaleString()}</time>
              </button>
            ))}
          </div>
          {list.data && <Pagination {...list.data.pagination} onChange={setPage} />}
        </Card>
        <Card className="support-conversation">
          {(selected || creating) && (
            <button type="button" className="support-back" onClick={() => select(null)}>
              <ArrowLeft size={14} /> Back to conversations
            </button>
          )}
          {creating ? (
            <form onSubmit={(e) => submit(e, 'create')} className="space-y-4">
              <h2 className="font-semibold">Open a support ticket</h2>
              <label className="field">
                Subject
                <input
                  className="input"
                  required
                  minLength={3}
                  maxLength={120}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                />
              </label>
              <label className="field">
                Describe your problem
                <textarea
                  className="input"
                  required
                  maxLength={4000}
                  rows={7}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                />
              </label>
              <p className="text-xs text-slate-400">
                Include the relevant order number. Do not send passwords or private VPN links.
              </p>
              <Button
                type="submit"
                busy={busy}
                disabled={!body.trim() || subject.trim().length < 3}
              >
                Send ticket
              </Button>
            </form>
          ) : !selected ? (
            <div className="support-placeholder">
              <span className="support-placeholder-icon">
                <MessagesSquare size={32} />
              </span>
              <h2 className="font-semibold">Your conversations</h2>
              <p className="text-sm text-slate-400 mt-2">
                Select a ticket to read messages and reply.
              </p>
            </div>
          ) : (
            <>
              {thread.error && <ErrorState error={thread.error} onRetry={thread.refresh} />}
              {thread.loading && !ticket && <LoadingState />}
              {ticket && (
                <>
                  <header className="support-thread-heading">
                    <div>
                      <h2 className="font-semibold break-words">{ticket.subject}</h2>
                      <p className="text-xs text-slate-400 mt-1">
                        <span className={`support-status ${ticket.status.toLowerCase()}`}>
                          {ticket.status === 'OPEN' ? 'Open' : 'Closed'}
                        </span>
                        <span>{ticket.customerName}</span>
                      </p>
                    </div>
                    <Button
                      busy={busy}
                      onClick={() => submit(null, ticket.status === 'OPEN' ? 'CLOSED' : 'OPEN')}
                    >
                      {ticket.status === 'OPEN' ? 'Close ticket' : 'Reopen ticket'}
                    </Button>
                  </header>
                  <div className="support-messages" aria-live="polite">
                    {thread.data.messages.map((message) => (
                      <article
                        key={message.id}
                        className={`support-message ${message.role === 'ADMIN' ? 'support-reply' : ''} ${message.role === (admin ? 'ADMIN' : 'CUSTOMER') ? 'is-own' : ''}`}
                      >
                        <div>
                          <strong>
                            {message.role === 'ADMIN' ? 'Support team' : ticket.customerName}
                          </strong>
                          <time>{new Date(message.createdAt).toLocaleString()}</time>
                        </div>
                        <p>{message.body}</p>
                      </article>
                    ))}
                  </div>
                  <Pagination {...thread.data.pagination} onChange={setMessagePage} />
                  {ticket.status === 'OPEN' ? (
                    <form className="support-composer" onSubmit={(e) => submit(e, 'reply')}>
                      <label className="field">
                        Your reply
                        <textarea
                          className="input"
                          required
                          maxLength={4000}
                          rows={4}
                          value={reply}
                          onChange={(e) => setReply(e.target.value)}
                        />
                      </label>
                      <div className="support-composer-footer">
                        <small>{reply.length.toLocaleString()} / 4,000</small>
                        <Button
                          variant="primary"
                          type="submit"
                          busy={busy}
                          disabled={!reply.trim()}
                        >
                          <Send size={14} />
                          Send reply
                        </Button>
                      </div>
                    </form>
                  ) : (
                    <p className="text-sm text-slate-400 mt-5">
                      This ticket is closed. Reopen it to continue the conversation.
                    </p>
                  )}
                </>
              )}
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
