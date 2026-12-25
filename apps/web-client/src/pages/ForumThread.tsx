import { Link } from 'react-router';
import { ArrowLeft, Reply } from 'lucide-react';
import { ForumThreadSkeleton } from '../components/Skeletons/PageSkeletons';
import { useForumThread } from '../hooks/useForumThread';
import { getCategorySlug } from '../types/forum';
import ForumThreadArticle from '../components/Forum/ForumThreadArticle';
import ForumCommentItem from '../components/Forum/ForumCommentItem';
import ForumReplySection from '../components/Forum/ForumReplySection';
import ForumDeleteConfirmModal from '../components/Forum/ForumDeleteConfirmModal';
import { useSEO } from '../hooks/useSEO';

export default function ForumThread() {
  const {
    thread,
    comments,
    loading,
    error,
    isTopic,
    user,
    canModerate,
    isOwnerOrAdmin,
    isEditingThread,
    editThreadData,
    setEditThreadData,
    startEditThread,
    cancelEditThread,
    handleUpdateThread,
    togglePin,
    toggleLock,
    handleDeleteThread,
    editingPostId,
    setEditingPostId,
    editPostContent,
    setEditPostContent,
    handleUpdatePost,
    handleDeletePost,
    deleteModal,
    closeDeleteModal,
    executeDelete,
    newComment,
    setNewComment,
    pendingImageRepl,
    handleReplImageSelect,
    clearReplImage,
    handlePostComment,
    t,
    language,
  } = useForumThread();

  const threadPlainText = thread?.content ? thread.content.replace(/[#*_`>[\]]/g, '').trim() : '';
  const threadCanonical =
    typeof window !== 'undefined'
      ? `https://crystaltidessmp.net${window.location.pathname}`
      : 'https://crystaltidessmp.net/forum';

  useSEO({
    title: thread?.title ? t('seo.forum_title', { title: thread.title }) : t('seo.thread_title'),
    description: threadPlainText ? threadPlainText.slice(0, 155) : t('seo.thread_desc'),
    ogType: 'article',
    noindex: !loading && (Boolean(error) || !thread),
    jsonLd: thread
      ? {
          '@context': 'https://schema.org',
          '@type': 'DiscussionForumPosting',
          headline: thread.title,
          text: threadPlainText.slice(0, 500),
          url: threadCanonical,
          mainEntityOfPage: threadCanonical,
          datePublished: thread.date,
          author: {
            '@type': 'Person',
            name: thread.author || 'Jugador de CrystalTides',
          },
          interactionStatistic: {
            '@type': 'InteractionCounter',
            interactionType: 'https://schema.org/CommentAction',
            userInteractionCount: comments.length,
          },
        }
      : undefined,
  });

  if (loading) {
    return <ForumThreadSkeleton label={t('forum_thread.loading')} />;
  }

  if (error || !thread) {
    return (
      <div
        style={{
          minHeight: '80dvh',
          paddingTop: '100px',
          textAlign: 'center',
          color: '#fff',
        }}
      >
        <h1>{error ?? t('forum_thread.not_found')}</h1>
        <Link
          to="/forum"
          className="btn-secondary focus-visible:outline-(--accent) inline-flex min-h-11 items-center focus-visible:outline-2 focus-visible:outline-offset-2"
          style={{ marginTop: '1rem' }}
        >
          {t('forum_thread.back_forum')}
        </Link>
      </div>
    );
  }

  return (
    <div
      style={{
        minHeight: '100dvh',
        paddingTop: '8rem',
        paddingBottom: '4rem',
        background: '#050505',
      }}
    >
      <div style={{ maxWidth: '900px', margin: '0 auto', padding: '0 2rem' }}>
        <div style={{ marginBottom: '2rem' }}>
          <Link
            to={isTopic ? `/forum/${getCategorySlug(thread.category_id)}` : '/forum/announcements'}
            className="focus-visible:outline-(--accent) inline-flex min-h-11 items-center gap-2 rounded-lg px-2 focus-visible:outline-2 focus-visible:outline-offset-2"
            style={{
              color: 'var(--muted)',
              textDecoration: 'none',
              marginBottom: '1rem',
            }}
          >
            <ArrowLeft aria-hidden="true" /> {t('forum_thread.back_link')}
          </Link>
        </div>

        <ForumThreadArticle
          thread={thread}
          isTopic={isTopic}
          isEditingThread={isEditingThread}
          editThreadData={editThreadData}
          isOwnerOrAdmin={isOwnerOrAdmin(thread.author_id)}
          isAdmin={canModerate}
          onEditThreadDataChange={setEditThreadData}
          onStartEditThread={startEditThread}
          onCancelEditThread={cancelEditThread}
          onUpdateThread={handleUpdateThread}
          onDeleteThread={handleDeleteThread}
          onTogglePin={togglePin}
          onToggleLock={toggleLock}
          t={t}
          language={language}
        />

        <div
          style={{
            padding: '2rem',
            background: 'rgba(255,255,255,0.02)',
            borderRadius: '16px',
            border: '1px solid rgba(255,255,255,0.12)',
          }}
        >
          <h2
            style={{
              color: '#fff',
              marginBottom: '2rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            <Reply aria-hidden="true" /> {t('forum_thread.comments')} ({comments.length})
          </h2>

          <div
            className="comments-list"
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '1.5rem',
              marginBottom: '3rem',
            }}
          >
            {comments.map((comment) => (
              <ForumCommentItem
                key={comment.id}
                comment={comment}
                isOwnerOrAdmin={isOwnerOrAdmin(comment.user_id)}
                isEditing={editingPostId === comment.id}
                editPostContent={editPostContent}
                onStartEdit={() => {
                  setEditingPostId(comment.id);
                  setEditPostContent(comment.content);
                }}
                onCancelEdit={() => setEditingPostId(null)}
                onSaveEdit={() => handleUpdatePost(comment.id)}
                onDelete={() => handleDeletePost(comment.id)}
                onEditContentChange={setEditPostContent}
                t={t}
              />
            ))}
          </div>

          <ForumReplySection
            user={user}
            threadLocked={thread.locked}
            isAdmin={canModerate}
            newComment={newComment}
            setNewComment={setNewComment}
            pendingImageRepl={pendingImageRepl}
            clearReplImage={clearReplImage}
            handleReplImageSelect={handleReplImageSelect}
            handlePostComment={handlePostComment}
            t={t}
          />
        </div>

        {/* DELETE MODAL */}
        {deleteModal && (
          <ForumDeleteConfirmModal
            deleteModal={deleteModal}
            onClose={closeDeleteModal}
            onConfirm={executeDelete}
          />
        )}
      </div>
    </div>
  );
}
