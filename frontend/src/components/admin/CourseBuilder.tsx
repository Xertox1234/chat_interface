import React, { useState, useCallback, useEffect } from 'react';
import ReactFlow, {
  type Node,
  type Edge,
  addEdge,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  type Connection,
  type NodeTypes,
  Handle,
  Position,
} from 'reactflow';
import 'reactflow/dist/style.css';
import { useAuth } from '../../contexts/AuthContext';

interface CourseBuilderProps {
  courseId: number;
  onSave?: (courseFlow: any) => void;
  onCancel?: () => void;
}

interface LessonNodeData {
  id: string;
  title: string;
  type: 'lesson' | 'quiz' | 'project' | 'milestone';
  duration?: number;
  completed?: boolean;
  locked?: boolean;
}

const LessonNode: React.FC<{ data: LessonNodeData }> = ({ data }) => {
  const getNodeStyle = () => {
    const baseStyle = "px-4 py-3 rounded-lg border-2 shadow-md min-w-[200px] text-center";
    
    switch (data.type) {
      case 'lesson':
        return `${baseStyle} bg-blue-50 border-blue-300 text-blue-900`;
      case 'quiz':
        return `${baseStyle} bg-green-50 border-green-300 text-green-900`;
      case 'project':
        return `${baseStyle} bg-purple-50 border-purple-300 text-purple-900`;
      case 'milestone':
        return `${baseStyle} bg-yellow-50 border-yellow-300 text-yellow-900`;
      default:
        return `${baseStyle} bg-gray-50 border-gray-300 text-gray-900`;
    }
  };

  const getIcon = () => {
    switch (data.type) {
      case 'lesson': return '📚';
      case 'quiz': return '❓';
      case 'project': return '🛠️';
      case 'milestone': return '🎯';
      default: return '📝';
    }
  };

  return (
    <div className={getNodeStyle()}>
      <Handle type="target" position={Position.Top} className="w-3 h-3" />
      
      <div className="flex items-center justify-center mb-2">
        <span className="text-xl mr-2">{getIcon()}</span>
        <span className="text-xs font-medium uppercase tracking-wide opacity-75">
          {data.type}
        </span>
      </div>
      
      <div className="font-semibold text-sm mb-1">{data.title}</div>
      
      {data.duration && (
        <div className="text-xs opacity-75">
          {data.duration} min
        </div>
      )}
      
      {data.completed && (
        <div className="absolute -top-2 -right-2 w-6 h-6 bg-green-500 rounded-full flex items-center justify-center">
          <span className="text-white text-xs">✓</span>
        </div>
      )}
      
      {data.locked && (
        <div className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 rounded-full flex items-center justify-center">
          <span className="text-white text-xs">🔒</span>
        </div>
      )}
      
      <Handle type="source" position={Position.Bottom} className="w-3 h-3" />
    </div>
  );
};

const nodeTypes: NodeTypes = {
  lessonNode: LessonNode,
};

export const CourseBuilder: React.FC<CourseBuilderProps> = ({
  courseId,
  onSave,
  onCancel
}) => {
  const { tokens } = useAuth();
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedNode, setSelectedNode] = useState<Node | null>(null);
  const [courseData, setCourseData] = useState<any>(null);
  const [showAddNode, setShowAddNode] = useState(false);
  const [newNodeData, setNewNodeData] = useState({
    title: '',
    type: 'lesson' as LessonNodeData['type'],
    duration: 15
  });

  useEffect(() => {
    loadCourseFlow();
  }, [courseId]);

  const loadCourseFlow = async () => {
    try {
      // Load course data and existing lessons
      const [courseResponse, lessonsResponse] = await Promise.all([
        fetch(`http://localhost:9000/api/courses/${courseId}`, {
          headers: { 'Authorization': `Bearer ${tokens?.accessToken}` }
        }),
        fetch(`http://localhost:9000/api/courses/${courseId}/lessons`, {
          headers: { 'Authorization': `Bearer ${tokens?.accessToken}` }
        })
      ]);

      if (courseResponse.ok && lessonsResponse.ok) {
        const courseResult = await courseResponse.json();
        const lessonsResult = await lessonsResponse.json();
        
        setCourseData(courseResult.data.course);
        
        const lessons = lessonsResult.data?.lessons || [];
        
        // Convert lessons to nodes
        const initialNodes: Node[] = lessons.map((lesson: any, index: number) => ({
          id: lesson.id.toString(),
          type: 'lessonNode',
          position: { x: 250 * (index % 4), y: 150 * Math.floor(index / 4) },
          data: {
            id: lesson.id.toString(),
            title: lesson.title,
            type: 'lesson',
            duration: lesson.durationMinutes,
            completed: false,
            locked: index > 0 // Lock all except first lesson
          }
        }));

        // Create sequential edges
        const initialEdges: Edge[] = [];
        for (let i = 0; i < initialNodes.length - 1; i++) {
          initialEdges.push({
            id: `e${initialNodes[i].id}-${initialNodes[i + 1].id}`,
            source: initialNodes[i].id,
            target: initialNodes[i + 1].id,
            type: 'smoothstep'
          });
        }

        setNodes(initialNodes);
        setEdges(initialEdges);
      }
    } catch (error) {
      console.error('Failed to load course flow:', error);
    }
  };

  const onConnect = useCallback(
    (params: Connection) => setEdges((eds) => addEdge({ ...params, type: 'smoothstep' }, eds)),
    [setEdges]
  );

  const onNodeClick = useCallback((_event: React.MouseEvent, node: Node) => {
    setSelectedNode(node);
  }, []);

  const addNewNode = () => {
    if (!newNodeData.title.trim()) return;

    const newNode: Node = {
      id: `new-${Date.now()}`,
      type: 'lessonNode',
      position: { x: Math.random() * 400, y: Math.random() * 400 },
      data: {
        id: `new-${Date.now()}`,
        title: newNodeData.title,
        type: newNodeData.type,
        duration: newNodeData.duration,
        completed: false,
        locked: true
      }
    };

    setNodes((nds) => [...nds, newNode]);
    setNewNodeData({ title: '', type: 'lesson', duration: 15 });
    setShowAddNode(false);
  };

  const deleteSelectedNode = () => {
    if (!selectedNode) return;
    
    setNodes((nds) => nds.filter((node) => node.id !== selectedNode.id));
    setEdges((eds) => eds.filter((edge) => 
      edge.source !== selectedNode.id && edge.target !== selectedNode.id
    ));
    setSelectedNode(null);
  };

  const saveCourseFlow = async () => {
    setIsLoading(true);
    try {
      const flowData = {
        nodes: nodes.map(node => ({
          id: node.id,
          position: node.position,
          data: node.data
        })),
        edges: edges.map(edge => ({
          id: edge.id,
          source: edge.source,
          target: edge.target
        }))
      };

      // Save flow configuration to course metadata
      const response = await fetch(`http://localhost:9000/api/courses/${courseId}/flow`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${tokens?.accessToken}`
        },
        body: JSON.stringify({ flow_data: flowData })
      });

      if (response.ok) {
        onSave?.(flowData);
      } else {
        throw new Error('Failed to save course flow');
      }
    } catch (error) {
      console.error('Course flow save error:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const nodeTypeOptions = [
    { value: 'lesson', label: 'Lesson', icon: '📚', color: 'blue' },
    { value: 'quiz', label: 'Quiz', icon: '❓', color: 'green' },
    { value: 'project', label: 'Project', icon: '🛠️', color: 'purple' },
    { value: 'milestone', label: 'Milestone', icon: '🎯', color: 'yellow' }
  ];

  return (
    <div className="h-screen flex flex-col bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Course Builder</h1>
            <p className="text-sm text-gray-600">
              {courseData?.title || 'Loading...'} - Visual Flow Editor
            </p>
          </div>
          <div className="flex space-x-3">
            <button
              onClick={() => setShowAddNode(true)}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              Add Node
            </button>
            <button
              onClick={deleteSelectedNode}
              disabled={!selectedNode}
              className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Delete Node
            </button>
            <button
              onClick={onCancel}
              className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={saveCourseFlow}
              disabled={isLoading}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50"
            >
              {isLoading ? 'Saving...' : 'Save Flow'}
            </button>
          </div>
        </div>
      </div>

      {/* React Flow Container */}
      <div className="flex-1 relative">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onNodeClick={onNodeClick}
          nodeTypes={nodeTypes}
          fitView
          className="bg-teal-50"
        >
          <Background />
          <Controls />
          <MiniMap 
            className="bg-white border border-gray-300"
            nodeColor={(node) => {
              const type = node.data?.type || 'lesson';
              const colors = {
                lesson: '#3b82f6',
                quiz: '#10b981',
                project: '#8b5cf6',
                milestone: '#f59e0b'
              };
              return colors[type as keyof typeof colors] || '#6b7280';
            }}
          />
        </ReactFlow>

        {/* Node Details Panel */}
        {selectedNode && (
          <div className="absolute top-4 right-4 w-80 bg-white rounded-lg shadow-lg border p-4">
            <h3 className="font-semibold text-lg mb-3">Node Details</h3>
            <div className="space-y-2">
              <div>
                <span className="text-sm font-medium text-gray-600">Title:</span>
                <p className="text-sm">{selectedNode.data.title}</p>
              </div>
              <div>
                <span className="text-sm font-medium text-gray-600">Type:</span>
                <p className="text-sm capitalize">{selectedNode.data.type}</p>
              </div>
              {selectedNode.data.duration && (
                <div>
                  <span className="text-sm font-medium text-gray-600">Duration:</span>
                  <p className="text-sm">{selectedNode.data.duration} minutes</p>
                </div>
              )}
            </div>
            <button
              onClick={() => setSelectedNode(null)}
              className="mt-3 w-full px-3 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200"
            >
              Close
            </button>
          </div>
        )}

        {/* Add Node Modal */}
        {showAddNode && (
          <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg shadow-xl p-6 w-96">
              <h3 className="text-lg font-semibold mb-4">Add New Node</h3>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Title
                  </label>
                  <input
                    type="text"
                    value={newNodeData.title}
                    onChange={(e) => setNewNodeData(prev => ({ ...prev, title: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Enter node title..."
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Type
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {nodeTypeOptions.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => setNewNodeData(prev => ({ ...prev, type: option.value as LessonNodeData['type'] }))}
                        className={`p-2 border rounded-lg text-left transition-colors ${
                          newNodeData.type === option.value
                            ? 'border-blue-500 bg-blue-50'
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        <div className="flex items-center">
                          <span className="text-lg mr-2">{option.icon}</span>
                          <span className="text-sm font-medium">{option.label}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Duration (minutes)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={newNodeData.duration}
                    onChange={(e) => setNewNodeData(prev => ({ ...prev, duration: parseInt(e.target.value) || 15 }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="flex space-x-3 mt-6">
                <button
                  onClick={() => setShowAddNode(false)}
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  onClick={addNewNode}
                  disabled={!newNodeData.title.trim()}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                >
                  Add Node
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Footer with Instructions */}
      <div className="bg-white border-t px-6 py-3">
        <div className="flex items-center justify-between text-sm text-gray-600">
          <div className="flex space-x-6">
            <span>• Click nodes to view details</span>
            <span>• Drag to connect nodes</span>
            <span>• Use controls to zoom and navigate</span>
          </div>
          <div>
            Nodes: {nodes.length} | Connections: {edges.length}
          </div>
        </div>
      </div>
    </div>
  );
};