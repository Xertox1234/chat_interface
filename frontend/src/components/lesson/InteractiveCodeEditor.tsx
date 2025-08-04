import React, { useEffect, useMemo } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { javascript } from '@codemirror/lang-javascript';
import { python } from '@codemirror/lang-python';
import { oneDark } from '@codemirror/theme-one-dark';
import { EditorView, Decoration, type DecorationSet } from '@codemirror/view';
import { StateField, StateEffect } from '@codemirror/state';
import { useStepProgression } from '../../contexts/StepContext';
import { addBreadcrumb } from '../../config/sentry';

interface InteractiveCodeEditorProps {
  highlights?: number[];
  language?: 'javascript' | 'python';
  readOnly?: boolean;
}

// Effect to add line highlights
const addHighlight = StateEffect.define<{from: number; to: number}>();

// State field to manage highlights
const highlightField = StateField.define<DecorationSet>({
  create() {
    return Decoration.none;
  },
  update(highlights, tr) {
    highlights = highlights.map(tr.changes);
    for (let e of tr.effects) {
      if (e.is(addHighlight)) {
        highlights = highlights.update({
          add: [highlightDecoration.range(e.value.from, e.value.to)]
        });
      }
    }
    return highlights;
  },
  provide: f => EditorView.decorations.from(f)
});

// Highlight decoration style
const highlightDecoration = Decoration.line({
  attributes: {
    style: 'background-color: rgba(59, 130, 246, 0.1); border-left: 3px solid rgb(59, 130, 246);'
  }
});

const InteractiveCodeEditor: React.FC<InteractiveCodeEditorProps> = ({
  highlights = [],
  language = 'javascript',
  readOnly = false
}) => {
  const { userCode, updateUserCode, currentStep } = useStepProgression();

  const extensions = useMemo(() => {
    const baseExtensions = [
      highlightField,
      language === 'javascript' ? javascript() : python(),
      EditorView.theme({
        '&': {
          fontSize: '14px'
        },
        '.cm-content': {
          padding: '12px',
          minHeight: '200px'
        },
        '.cm-focused': {
          outline: 'none'
        },
        '.cm-editor': {
          borderRadius: '8px'
        }
      })
    ];

    if (readOnly) {
      baseExtensions.push(EditorView.editable.of(false));
    }

    return baseExtensions;
  }, [language, readOnly]);

  const handleChange = (code: string) => {
    updateUserCode(code);
    
    addBreadcrumb('Code editor content changed', 'lesson', {
      codeLength: code.length,
      stepNumber: currentStep?.stepNumber,
      language
    });
  };

  // Apply highlights when they change
  useEffect(() => {
    // This would be handled by the CodeMirror extensions
    // For now, we'll log the highlights for debugging
    if (highlights.length > 0) {
      addBreadcrumb('Code highlights applied', 'lesson', {
        highlightedLines: highlights,
        stepNumber: currentStep?.stepNumber
      });
    }
  }, [highlights, currentStep?.stepNumber]);

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 overflow-hidden hover-lift transition-smooth">
      {/* Editor Header */}
      <div className="flex items-center justify-between px-3 sm:px-4 py-2 bg-gray-50 dark:bg-gray-700 border-b border-gray-200 dark:border-gray-600">
        <div className="flex items-center space-x-2 sm:space-x-3 min-w-0 flex-1">
          <div className="flex space-x-1">
            <div className="w-2 h-2 sm:w-3 sm:h-3 bg-red-500 rounded-full"></div>
            <div className="w-2 h-2 sm:w-3 sm:h-3 bg-yellow-500 rounded-full"></div>
            <div className="w-2 h-2 sm:w-3 sm:h-3 bg-green-500 rounded-full"></div>
          </div>
          <span className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 font-mono truncate">
            {currentStep?.title || 'Code Editor'}
          </span>
        </div>
        
        <div className="flex items-center space-x-1 sm:space-x-2 flex-shrink-0">
          <span className="px-1.5 py-0.5 sm:px-2 sm:py-1 bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-300 text-xs font-medium rounded">
            {language}
          </span>
          {readOnly && (
            <span className="hidden sm:inline px-2 py-1 bg-gray-100 dark:bg-gray-600 text-gray-600 dark:text-gray-300 text-xs font-medium rounded">
              Read Only
            </span>
          )}
        </div>
      </div>

      {/* Code Editor */}
      <div className="relative">
        <CodeMirror
          value={userCode}
          onChange={handleChange}
          extensions={extensions}
          theme={oneDark}
          editable={!readOnly}
          height="300px"
          className="text-sm"
          basicSetup={{
            lineNumbers: true,
            foldGutter: false,
            dropCursor: false,
            allowMultipleSelections: false,
            indentOnInput: true,
            bracketMatching: true,
            closeBrackets: true,
            autocompletion: true,
            highlightSelectionMatches: false,
            searchKeymap: false
          }}
        />
        
        {/* Highlight overlay for visual emphasis */}
        {highlights.length > 0 && (
          <div className="absolute top-0 left-0 right-0 pointer-events-none">
            {highlights.map((lineNum, index) => (
              <div
                key={index}
                className="absolute left-0 right-0 bg-blue-500/10 border-l-2 border-blue-500 animate-highlight-flash"
                style={{
                  top: `${(lineNum - 1) * 1.5}em`,
                  height: '1.5em',
                  animationDelay: `${index * 0.2}s`
                }}
              />
            ))}
          </div>
        )}
      </div>

      {/* Editor Footer */}
      <div className="flex items-center justify-between px-3 sm:px-4 py-2 bg-gray-50 dark:bg-gray-700 border-t border-gray-200 dark:border-gray-600">
        <div className="flex items-center space-x-2 sm:space-x-4 text-xs text-gray-500 dark:text-gray-400">
          <span className="hidden sm:inline">Lines: {userCode.split('\n').length}</span>
          <span>Chars: {userCode.length}</span>
          {highlights.length > 0 && (
            <span className="text-blue-600 dark:text-blue-400">
              {highlights.length} highlighted
            </span>
          )}
        </div>
        
        <div className="flex items-center space-x-1 sm:space-x-2">
          <button
            onClick={() => {
              navigator.clipboard.writeText(userCode);
              addBreadcrumb('Code copied to clipboard', 'lesson', {
                codeLength: userCode.length
              });
            }}
            className="px-2 py-1 text-xs text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 transition-smooth hover-scale focus-ring"
          >
            <span className="hidden sm:inline">📋 Copy</span>
            <span className="sm:hidden">📋</span>
          </button>
          <button
            onClick={() => {
              updateUserCode(currentStep?.codeTemplate || '');
              addBreadcrumb('Code reset to template', 'lesson', {
                stepNumber: currentStep?.stepNumber
              });
            }}
            className="px-2 py-1 text-xs text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 transition-smooth hover-scale focus-ring"
          >
            🔄 Reset
          </button>
        </div>
      </div>
    </div>
  );
};

export default InteractiveCodeEditor;